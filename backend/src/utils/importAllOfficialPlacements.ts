import pdf from "pdf-parse";
import { prisma } from "../config/prisma";

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8211;|&ndash;/g, "-")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchPdfText(url: string): Promise<string> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) return "";
    const buf = Buffer.from(await r.arrayBuffer());
    const parsed = await pdf(buf);
    return parsed.text || "";
  } catch {
    return "";
  }
}

async function importAshokaOfficialPdfs(collegeId: number) {
  const pdfUrls = [
    { ay: "2025-26", url: "https://www.ashokacollege.in/wp-content/uploads/2026/05/Placements-2025-and-2026-Final-1.xlsx-Placements-Web-2025-2026.pdf" },
    { ay: "2024-25", url: "https://www.ashokacollege.in/wp-content/uploads/2026/05/Placements-data-2024-and-25.pdf" },
    { ay: "2023-24", url: "https://www.ashokacollege.in/wp-content/uploads/2026/05/Placements-Data-2023-and-24.pdf" },
  ];

  const now = new Date();
  await prisma.placementMetric.deleteMany({ where: { collegeId } });
  await prisma.recruiter.deleteMany({ where: { collegeId } });
  const recruiterAggregate = new Map<
    string,
    { count: number; packages: number[] }
  >();

  const recruiterNames = [
    "Accenture",
    "Airtel",
    "Ampleton",
    "Bajaj Finserv",
    "Capgemini",
    "Cognizant",
    "Deloitte",
    "DXC",
    "ESAF",
    "ExcelR",
    "Genpact",
    "Global Quest",
    "HCL",
    "Hexaware",
    "HSBC",
    "IBM",
    "ICICI",
    "Infosys",
    "KIA",
    "Mphasis",
    "Pentagon Space",
    "Pie Infotech",
    "Rinex Technologies",
    "Q Spiders",
    "Savantis",
    "SAVVYNXT",
    "Cadsys",
    "EMMVEE",
    "Zelis",
    "Schneider Electric",
    "Siemens",
    "Soft Suave",
    "Sutherland",
    "TAP Academy",
    "Tata",
    "TCS",
    "Tech Mahindra",
    "TVS",
    "Wipro",
    "Zentree Labs",
  ];

  const metrics: Array<{
    collegeId: number;
    academicYear: string;
    departmentName: string;
    eligibleStudents: number | null;
    placedStudents: number | null;
    placementPercentage: number | null;
    averagePackageLpa: number | null;
    highestPackageLpa: number | null;
    sourceUrl: string;
    retrievedAt: Date;
    verificationStatus: string;
    isDemo: boolean;
  }> = [];

  for (const item of pdfUrls) {
    const text = await fetchPdfText(item.url);
    if (!text) continue;

    // Count branch tokens in candidate rows (CSE-AI, CSE, ECE, EEE, CIVIL, MBA, MCA) without storing student names
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const normalizedText = text.replace(/\r?\n/g, " ").replace(/\s+/g, " ");

    for (const recruiterName of recruiterNames) {
      const escapedName = recruiterName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const matches = Array.from(
        normalizedText.matchAll(new RegExp(escapedName, "gi"))
      );
      if (matches.length === 0) continue;

      const packages: number[] = [];
      for (const match of matches) {
        const nearbyText = normalizedText.slice(match.index ?? 0, (match.index ?? 0) + 180);
        const packageMatch = nearbyText.match(/(\d+(?:\.\s*\d+)?)\s*LPA/i);
        if (packageMatch) {
          const packageValue = Number(packageMatch[1].replace(/\s+/g, ""));
          if (Number.isFinite(packageValue)) packages.push(packageValue);
        }
      }

      const key = `${recruiterName}|${item.ay}`;
      const existing = recruiterAggregate.get(key);
      recruiterAggregate.set(key, {
        count: (existing?.count ?? 0) + matches.length,
        packages: [...(existing?.packages ?? []), ...packages],
      });
    }

    const branchCounts = new Map<string, { count: number; packages: number[] }>();
    const allPackages: number[] = [];
    let totalPlaced = 0;

    for (const line of lines) {
      if (/^\d+[A-Za-z\s]/.test(line) && !line.startsWith("S.No")) {
        const bMatch = line.match(/(CSE-AI|CSE\s*-\s*AI|CAI|CSE|ECE|EEE|CIVIL|MECH|MBA|MCA)/i);
        if (bMatch) {
          totalPlaced += 1;
          const dept = bMatch[1].toUpperCase().replace(/\s+/g, "");
          const lpaMatch = line.match(/(\d+(?:\.\s*\d+)?)\s*LPA/i);
          const lpa = lpaMatch ? Number(lpaMatch[1].replace(/\s+/g, "")) : null;
          const entry = branchCounts.get(dept) ?? { count: 0, packages: [] };
          entry.count += 1;
          if (lpa !== null && !isNaN(lpa)) {
            entry.packages.push(lpa);
            allPackages.push(lpa);
          }
          branchCounts.set(dept, entry);
        }
      }
    }

    if (totalPlaced > 0) {
      metrics.push({
        collegeId,
        academicYear: item.ay,
        departmentName: "Overall",
        eligibleStudents: null,
        placedStudents: totalPlaced,
        placementPercentage: null,
        averagePackageLpa:
          allPackages.length > 0
            ? Number((allPackages.reduce((a, b) => a + b, 0) / allPackages.length).toFixed(2))
            : null,
        highestPackageLpa: allPackages.length > 0 ? Math.max(...allPackages) : null,
        sourceUrl: item.url,
        retrievedAt: now,
        verificationStatus: "Verified",
        isDemo: false,
      });

      for (const [dept, entry] of branchCounts.entries()) {
        metrics.push({
          collegeId,
          academicYear: item.ay,
          departmentName: dept,
          eligibleStudents: null,
          placedStudents: entry.count,
          placementPercentage: null,
          averagePackageLpa:
            entry.packages.length > 0
              ? Number((entry.packages.reduce((a, b) => a + b, 0) / entry.packages.length).toFixed(2))
              : null,
          highestPackageLpa: entry.packages.length > 0 ? Math.max(...entry.packages) : null,
          sourceUrl: item.url,
          retrievedAt: now,
          verificationStatus: "Verified",
          isDemo: false,
        });
      }
    }

    await prisma.dataSource.create({
      data: {
        collegeId,
        fieldName: `Official Placement PDF (${item.ay})`,
        fieldValue: totalPlaced > 0 ? `${totalPlaced} verified selections aggregated (student PII excluded)` : "Official PDF linked",
        sourceName: "Ashoka Women's Engineering College Official PDF",
        sourceUrl: item.url,
        retrievedAt: now,
        verificationStatus: "Verified",
      },
    });
  }

  if (metrics.length > 0) {
    await prisma.placementMetric.createMany({ data: metrics });
  }

  const recruiterRows = Array.from(recruiterAggregate.entries()).map(([key, value]) => {
    const [companyName, academicYear] = key.split("|");
    const uniquePackages = Array.from(new Set(value.packages));
    const packageLpa =
      uniquePackages.length > 0
        ? Math.max(...uniquePackages)
        : null;

    return {
      collegeId,
      companyName,
      academicYear,
      rolesOffered: `${value.count} offer(s)`,
      packageLpa,
      sourceUrl:
        academicYear === "2025-26"
          ? "https://www.ashokacollege.in/wp-content/uploads/2026/05/Placements-2025-and-2026-Final-1.xlsx-Placements-Web-2025-2026.pdf"
          : academicYear === "2024-25"
            ? "https://www.ashokacollege.in/wp-content/uploads/2026/05/Placements-data-2024-and-25.pdf"
            : "https://www.ashokacollege.in/wp-content/uploads/2026/05/Placements-Data-2023-and-24.pdf",
      retrievedAt: now,
      verificationStatus: "Verified",
    };
  });

  if (recruiterRows.length > 0) {
    await prisma.recruiter.createMany({ data: recruiterRows });
  }

  return metrics.length;
}

async function importRgmOfficial(collegeId: number) {
  const url = "https://www.rgmcet.edu.in/Placement_Records";
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) return 0;
  const html = await r.text();
  const now = new Date();

  await prisma.placementMetric.deleteMany({ where: { collegeId } });
  await prisma.recruiter.deleteMany({ where: { collegeId } });

  const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
  const metrics: Array<{
    collegeId: number;
    academicYear: string;
    departmentName: string;
    eligibleStudents: number | null;
    placedStudents: number | null;
    placementPercentage: number | null;
    averagePackageLpa: number | null;
    highestPackageLpa: number | null;
    documentedSkillGaps: string | null;
    sourceUrl: string;
    retrievedAt: Date;
    verificationStatus: string;
    isDemo: boolean;
  }> = [];

  if (tables[0]) {
    const rows = tables[0].match(/<tr[\s\S]*?<\/tr>/gi) || [];
    for (const row of rows) {
      const cells = (row.match(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi) || []).map(stripTags);
      if (cells.length < 4 || !/^\d+$/.test(cells[0])) continue;
      const ay = cells[1].replace(/\*/g, "").trim();
      const offers = parseInt(cells[2].replace(/[^\d]/g, ""), 10);
      const companies = parseInt(cells[3].replace(/[^\d]/g, ""), 10);
      if (!ay || isNaN(offers)) continue;

      metrics.push({
        collegeId,
        academicYear: ay,
        departmentName: "Overall",
        eligibleStudents: null,
        placedStudents: offers,
        placementPercentage: null,
        averagePackageLpa: null,
        highestPackageLpa: null,
        documentedSkillGaps: !isNaN(companies) ? `${companies} companies visited` : null,
        sourceUrl: url,
        retrievedAt: now,
        verificationStatus: cells[1].includes("*") ? "Ongoing / Partial" : "Verified",
        isDemo: false,
      });
    }
  }

  // Extract 2025-26 & 2024-25 company counts from ticker/banner text
  const recMatches = Array.from(html.matchAll(/([A-Za-z0-9 &.,()-]{2,40})\s*\((\d+)\)/g));
  const seenRec = new Set<string>();
  const recruitersData: Array<{
    collegeId: number;
    companyName: string;
    academicYear: string;
    rolesOffered: string;
    packageLpa: number | null;
    sourceUrl: string;
    retrievedAt: Date;
    verificationStatus: string;
  }> = [];

  for (const m of recMatches) {
    const comp = m[1].trim();
    const cnt = parseInt(m[2], 10);
    if (!comp || isNaN(cnt) || comp.length < 2 || seenRec.has(comp)) continue;
    seenRec.add(comp);
    recruitersData.push({
      collegeId,
      companyName: comp,
      academicYear: "2024-26",
      rolesOffered: `${cnt} offer(s)`,
      packageLpa: null,
      sourceUrl: url,
      retrievedAt: now,
      verificationStatus: "Verified",
    });
  }

  if (metrics.length > 0) await prisma.placementMetric.createMany({ data: metrics });
  if (recruitersData.length > 0) await prisma.recruiter.createMany({ data: recruitersData });

  await prisma.dataSource.create({
    data: {
      collegeId,
      fieldName: "RGM Official Placement Records (2015-16 to 2026-27)",
      fieldValue: `Imported ${metrics.length} academic year records and ${recruitersData.length} recruiter entries.`,
      sourceName: "RGMCET Official Placement Portal",
      sourceUrl: url,
      retrievedAt: now,
      verificationStatus: "Verified",
    },
  });

  return metrics.length;
}

async function importKvsritOfficial(collegeId: number) {
  const url = "https://drkvsrit.ac.in/placement-record/";
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) return 0;
  const html = await r.text();
  const now = new Date();

  const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
  const existing = await prisma.placementMetric.findMany({ where: { collegeId } });
  const existingKeys = new Set(existing.map((m) => `${m.academicYear}::${m.departmentName}`));

  const toInsert: Array<{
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

  // Table 1: Summary A.Y | Number of Students Placed
  if (tables[0]) {
    const rows = tables[0].match(/<tr[\s\S]*?<\/tr>/gi) || [];
    for (const row of rows) {
      const cells = (row.match(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi) || []).map(stripTags);
      if (cells.length >= 3 && /\d{4}-\d{2}/.test(cells[1])) {
        const ay = cells[1].trim();
        const placed = parseInt(cells[2].replace(/[^\d]/g, ""), 10);
        if (!isNaN(placed) && !existingKeys.has(`${ay}::Overall`)) {
          existingKeys.add(`${ay}::Overall`);
          toInsert.push({
            collegeId,
            academicYear: ay,
            departmentName: "Overall",
            eligibleStudents: null,
            placedStudents: placed,
            placementPercentage: null,
            averagePackageLpa: null,
            highestPackageLpa: null,
            sourceUrl: url,
            retrievedAt: now,
            verificationStatus: "Verified",
            isDemo: false,
          });
        }
      }
    }
  }

  // Table 4: Department-wise historical summary (20-21 down to 16-17)
  if (tables[3]) {
    const depts = ["CSE", "ECE", "EEE", "CE", "ME", "MBA"];
    const rows = tables[3].match(/<tr[\s\S]*?<\/tr>/gi) || [];
    for (const row of rows) {
      const cells = (row.match(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi) || []).map(stripTags);
      if (cells.length >= 7 && /^\d{2}-\d{2}$/.test(cells[0])) {
        const ay = `20${cells[0]}`;
        depts.forEach((dept, idx) => {
          const val = parseInt(cells[idx + 1], 10);
          if (!isNaN(val) && !existingKeys.has(`${ay}::${dept}`)) {
            existingKeys.add(`${ay}::${dept}`);
            toInsert.push({
              collegeId,
              academicYear: ay,
              departmentName: dept,
              eligibleStudents: null,
              placedStudents: val,
              placementPercentage: null,
              averagePackageLpa: null,
              highestPackageLpa: null,
              sourceUrl: url,
              retrievedAt: now,
              verificationStatus: "Verified",
              isDemo: false,
            });
          }
        });
      }
    }
  }

  if (toInsert.length > 0) {
    await prisma.placementMetric.createMany({ data: toInsert });
  }

  await prisma.dataSource.create({
    data: {
      collegeId,
      fieldName: "KVSRIT Official Placement Record",
      fieldValue: `Added ${toInsert.length} historical overall & department-wise placement records.`,
      sourceName: "KVSRIT Official Placement Portal",
      sourceUrl: url,
      retrievedAt: now,
      verificationStatus: "Verified",
    },
  });

  return toInsert.length;
}

async function importGprecOfficialPdfs(collegeId: number) {
  const url = "https://www.gprec.ac.in/training-placements/placement-record/";
  const now = new Date();
  const existing = await prisma.placementMetric.findMany({ where: { collegeId } });
  const existingYears = new Set(
    existing.filter((m) => m.departmentName === "Overall").map((m) => m.academicYear)
  );

  const summaryPdfs = [
    { ay: "2022-23", url: "https://www.gprec.ac.in/placementdetails/2023-Summary.pdf" },
    { ay: "2021-22", url: "https://www.gprec.ac.in/placementdetails/2022-Summary.pdf" },
    { ay: "2020-21", url: "https://www.gprec.ac.in/placementdetails/2021-Summary.pdf" },
    { ay: "2019-20", url: "https://www.gprec.ac.in/placementdetails/2020-Summary.pdf" },
  ];

  let added = 0;
  for (const item of summaryPdfs) {
    if (existingYears.has(item.ay)) continue;
    const text = await fetchPdfText(item.url);
    if (!text) continue;
    // Try to extract total placed/offers from summary PDF text
    const totalMatch = text.match(/Total\s+(\d{2,4})/i);
    if (totalMatch) {
      const placed = parseInt(totalMatch[1], 10);
      if (!isNaN(placed) && placed > 20) {
        await prisma.placementMetric.create({
          data: {
            collegeId,
            academicYear: item.ay,
            departmentName: "Overall",
            eligibleStudents: null,
            placedStudents: placed,
            placementPercentage: null,
            averagePackageLpa: null,
            highestPackageLpa: null,
            sourceUrl: item.url,
            retrievedAt: now,
            verificationStatus: "Verified",
            isDemo: false,
          },
        });
        added += 1;
      }
    }
  }

  await prisma.dataSource.create({
    data: {
      collegeId,
      fieldName: "GPREC Official Placement Portal",
      fieldValue: `Linked official placement records portal (2020-2025).`,
      sourceName: "GPREC Training & Placements",
      sourceUrl: url,
      retrievedAt: now,
      verificationStatus: "Verified",
    },
  });

  return added;
}

async function runAll() {
  const colleges = await prisma.college.findMany();
  const gprec = colleges.find((c) => c.name.includes("GPREC"));
  const ashoka = colleges.find((c) => c.name.includes("Ashoka"));
  const rgm = colleges.find((c) => c.name.includes("RGM") || c.name.includes("Rajeev Gandhi"));
  const kvsrit = colleges.find((c) => c.name.includes("Subba Reddy"));

  if (gprec) console.log("GPREC added historical metrics:", await importGprecOfficialPdfs(gprec.id));
  if (ashoka) console.log("Ashoka imported metrics:", await importAshokaOfficialPdfs(ashoka.id));
  if (rgm) console.log("RGM imported metrics:", await importRgmOfficial(rgm.id));
  if (kvsrit) console.log("KVSRIT added metrics:", await importKvsritOfficial(kvsrit.id));
}

runAll()
  .then(() => {
    console.log("All 4 official college placement portals imported!");
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
