import { prisma } from "../config/prisma";

const GPCET_URL = "https://www.gpcet.ac.in/placement-record/";

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8211;|&ndash;/g, "-")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseLpa(ctc: string): number | null {
  const m = ctc.match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function normalizeAcademicYear(yop: string, currentTabYear: string): string {
  const yr = parseInt(yop, 10);
  if (!isNaN(yr) && yr >= 2017 && yr <= 2028) {
    return `${yr - 1}-${String(yr).slice(2)}`;
  }
  return currentTabYear || "2025-26";
}

export async function importGpcetLivePlacementRecords(): Promise<{
  totalRowsParsed: number;
  metricsInserted: number;
  recruitersInserted: number;
}> {
  const resp = await fetch(GPCET_URL, { signal: AbortSignal.timeout(20000) });
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${GPCET_URL}: HTTP ${resp.status}`);
  }
  const html = await resp.text();

  const gpcet = await prisma.college.findFirst({
    where: {
      OR: [{ name: { contains: "GPCET" } }, { name: { contains: "Pullaiah" } }],
    },
  });
  if (!gpcet) {
    throw new Error("GPCET college record not found in database.");
  }

  // Parse all <table> blocks in the HTML
  const tableRegex = /<table[\s\S]*?<\/table>/gi;
  const rowRegex = /<tr[\s\S]*?<\/tr>/gi;
  const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;

  const yearBranchAgg = new Map<string, { count: number; packages: number[] }>();
  const yearOverallAgg = new Map<string, { count: number; packages: number[] }>();
  const recruiterAgg = new Map<string, { count: number; packages: number[] }>();

  let totalRowsParsed = 0;
  let tableMatch: RegExpExecArray | null;

  while ((tableMatch = tableRegex.exec(html)) !== null) {
    const tableHtml = tableMatch[0];
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
      const cells: string[] = [];
      let cellMatch: RegExpExecArray | null;
      cellRegex.lastIndex = 0;
      while ((cellMatch = cellRegex.exec(rowMatch[0])) !== null) {
        cells.push(stripTags(cellMatch[1]));
      }

      // Expected columns: [S.N, ROLL NUMBER, Name of the Candidate, Branch, Year of Passing, Company Selected, CTC]
      if (cells.length < 6) continue;
      if (!/^\d+$/.test(cells[0])) continue; // skip header rows

      // Strictly ignore cells[1] (Roll Number) and cells[2] (Student Name)
      const branch = (cells[3] || "").toUpperCase().trim();
      const yop = (cells[4] || "").trim();
      const company = (cells[5] || "").trim();
      const ctcRaw = cells[6] || "";

      if (!branch) continue;
      totalRowsParsed += 1;

      const ay = normalizeAcademicYear(yop, "2025-26");
      const lpa = parseLpa(ctcRaw);

      // Overall year aggregation
      const ov = yearOverallAgg.get(ay) ?? { count: 0, packages: [] };
      ov.count += 1;
      if (lpa !== null) ov.packages.push(lpa);
      yearOverallAgg.set(ay, ov);

      // Branch-wise aggregation
      const ybKey = `${ay}::${branch}`;
      const yb = yearBranchAgg.get(ybKey) ?? { count: 0, packages: [] };
      yb.count += 1;
      if (lpa !== null) yb.packages.push(lpa);
      yearBranchAgg.set(ybKey, yb);

      // Recruiter aggregation
      if (company) {
        const recKey = `${ay}::${company}`;
        const rec = recruiterAgg.get(recKey) ?? { count: 0, packages: [] };
        rec.count += 1;
        if (lpa !== null) rec.packages.push(lpa);
        recruiterAgg.set(recKey, rec);
      }
    }
  }

  if (totalRowsParsed === 0) {
    throw new Error("No placement table rows found on GPCET placement-record page.");
  }

  const now = new Date();
  await prisma.placementMetric.deleteMany({ where: { collegeId: gpcet.id } });
  await prisma.recruiter.deleteMany({ where: { collegeId: gpcet.id } });

  const metricsData: Array<{
    collegeId: number;
    academicYear: string;
    departmentName: string;
    eligibleStudents: number | null;
    placedStudents: number;
    placementPercentage: number | null;
    averagePackageLpa: number | null;
    highestPackageLpa: number | null;
    sourceUrl: string;
    retrievedAt: Date;
    verificationStatus: string;
    isDemo: boolean;
  }> = [];

  for (const [ay, v] of yearOverallAgg.entries()) {
    metricsData.push({
      collegeId: gpcet.id,
      academicYear: ay,
      departmentName: "Overall",
      eligibleStudents: null, // Not published on placement-record page
      placedStudents: v.count,
      placementPercentage: null,
      averagePackageLpa:
        v.packages.length > 0
          ? Number((v.packages.reduce((a, b) => a + b, 0) / v.packages.length).toFixed(2))
          : null,
      highestPackageLpa: v.packages.length > 0 ? Math.max(...v.packages) : null,
      sourceUrl: GPCET_URL,
      retrievedAt: now,
      verificationStatus: "Verified",
      isDemo: false,
    });
  }

  for (const [key, v] of yearBranchAgg.entries()) {
    const [ay, dept] = key.split("::");
    metricsData.push({
      collegeId: gpcet.id,
      academicYear: ay,
      departmentName: dept,
      eligibleStudents: null,
      placedStudents: v.count,
      placementPercentage: null,
      averagePackageLpa:
        v.packages.length > 0
          ? Number((v.packages.reduce((a, b) => a + b, 0) / v.packages.length).toFixed(2))
          : null,
      highestPackageLpa: v.packages.length > 0 ? Math.max(...v.packages) : null,
      sourceUrl: GPCET_URL,
      retrievedAt: now,
      verificationStatus: "Verified",
      isDemo: false,
    });
  }

  await prisma.placementMetric.createMany({ data: metricsData });

  const recruitersData = Array.from(recruiterAgg.entries()).map(([key, v]) => {
    const [ay, companyName] = key.split("::");
    const avgPkg =
      v.packages.length > 0
        ? Number((v.packages.reduce((a, b) => a + b, 0) / v.packages.length).toFixed(2))
        : null;
    return {
      collegeId: gpcet.id,
      companyName,
      academicYear: ay,
      rolesOffered: `${v.count} selection(s)`,
      packageLpa: avgPkg,
      sourceUrl: GPCET_URL,
      retrievedAt: now,
      verificationStatus: "Verified",
    };
  });

  await prisma.recruiter.createMany({ data: recruitersData });

  await prisma.dataSource.create({
    data: {
      collegeId: gpcet.id,
      fieldName: "Official Branch-Wise Placement Records",
      fieldValue: `Imported ${totalRowsParsed} verified placement selections aggregated across ${yearOverallAgg.size} academic year(s) (student PII excluded).`,
      sourceName: "GPCET Official Placement Record",
      sourceUrl: GPCET_URL,
      retrievedAt: now,
      verificationStatus: "Verified",
    },
  });

  return {
    totalRowsParsed,
    metricsInserted: metricsData.length,
    recruitersInserted: recruitersData.length,
  };
}

if (require.main === module) {
  importGpcetLivePlacementRecords()
    .then((res) => {
      console.log("GPCET Live Import Result:", res);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Import failed:", err);
      process.exit(1);
    });
}
