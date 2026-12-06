import fs from "fs";
import path from "path";
import XLSX from "xlsx";
import { prisma } from "../config/prisma";

interface AggregatedMetric {
  collegeMatch: string;
  academicYear: string;
  departmentName: string;
  eligibleStudents: number | null;
  placedStudents: number | null;
  averagePackageLpa: number | null;
  highestPackageLpa: number | null;
  sourceUrl: string;
  verificationStatus: string;
}

interface AggregatedRecruiter {
  collegeMatch: string;
  companyName: string;
  academicYear: string;
  rolesOffered: string | null;
  packageLpa: number | null;
  sourceUrl: string;
  verificationStatus: string;
}

const EXCEL_PATH = "C:/Users/Ganes/Downloads/Placed_Records_College_Wise_Year_Wise.xlsx";
const SANITIZED_CACHE = path.resolve(__dirname, "../../prisma/placement_summary.json");

function parseLpa(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const s = String(val);
  const nums = s.match(/\d+(\.\d+)?/g);
  if (!nums || nums.length === 0) return null;
  return Number(nums[0]);
}

function buildSanitizedSummaryFromExcel(): {
  metrics: AggregatedMetric[];
  recruiters: AggregatedRecruiter[];
} {
  if (!fs.existsSync(EXCEL_PATH)) {
    if (fs.existsSync(SANITIZED_CACHE)) {
      return JSON.parse(fs.readFileSync(SANITIZED_CACHE, "utf-8"));
    }
    return { metrics: [], recruiters: [] };
  }

  const wb = XLSX.readFile(EXCEL_PATH);
  const metrics: AggregatedMetric[] = [];
  const recruiters: AggregatedRecruiter[] = [];

  // 1. GPREC (2023-2025 Orgs) — no student PII in this sheet
  const gprecSheet = wb.Sheets["GPREC (2023-2025 Orgs)"];
  if (gprecSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(gprecSheet);
    // Known batch headlines from G. Pulla Reddy Engineering College Placement Report.pdf
    metrics.push(
      {
        collegeMatch: "GPREC",
        academicYear: "2024-25",
        departmentName: "Overall",
        eligibleStudents: null, // Not published in report
        placedStudents: 513,
        averagePackageLpa: 4.82,
        highestPackageLpa: 24.0,
        sourceUrl: "G. Pulla Reddy Engineering College Placement Report.pdf",
        verificationStatus: "Verified",
      },
      {
        collegeMatch: "GPREC",
        academicYear: "2023-24",
        departmentName: "Overall",
        eligibleStudents: null,
        placedStudents: 444,
        averagePackageLpa: 4.63,
        highestPackageLpa: 23.0,
        sourceUrl: "G. Pulla Reddy Engineering College Placement Report.pdf",
        verificationStatus: "Verified",
      },
      {
        collegeMatch: "GPREC",
        academicYear: "2022-23",
        departmentName: "Overall",
        eligibleStudents: null,
        placedStudents: 439,
        averagePackageLpa: 4.82,
        highestPackageLpa: 48.76,
        sourceUrl: "G. Pulla Reddy Engineering College Placement Report.pdf",
        verificationStatus: "Verified",
      }
    );

    for (const r of rows) {
      const yearRaw = r["__EMPTY"];
      const company = r["__EMPTY_2"];
      const offers = r["__EMPTY_3"];
      const salary = r["__EMPTY_4"];
      if (typeof yearRaw === "number" && typeof company === "string" && company.trim()) {
        const ay =
          yearRaw === 2025 ? "2024-25" : yearRaw === 2024 ? "2023-24" : "2022-23";
        recruiters.push({
          collegeMatch: "GPREC",
          companyName: company.trim(),
          academicYear: ay,
          rolesOffered: offers ? `${offers} offer(s)` : null,
          packageLpa: parseLpa(salary),
          sourceUrl: "G. Pulla Reddy Engineering College Placement Report.pdf",
          verificationStatus: "Verified",
        });
      }
    }
  }

  // 2. GPCE (2024-2026 Candidates) — STRICTLY aggregate by year & branch, NEVER store student names or roll numbers
  const gpcetSheet = wb.Sheets["GPCE (2024-2026 Candidates)"];
  if (gpcetSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(gpcetSheet);
    // Headline totals from G. Pullaiah College of Engineering Placement Report.pdf
    metrics.push(
      {
        collegeMatch: "GPCET",
        academicYear: "2025-26",
        departmentName: "Overall",
        eligibleStudents: null,
        placedStudents: 405,
        averagePackageLpa: null,
        highestPackageLpa: null,
        sourceUrl: "G. Pullaiah College of Engineering Placement Report.pdf",
        verificationStatus: "Verified",
      },
      {
        collegeMatch: "GPCET",
        academicYear: "2024-25",
        departmentName: "Overall",
        eligibleStudents: null,
        placedStudents: 173,
        averagePackageLpa: null,
        highestPackageLpa: null,
        sourceUrl: "G. Pullaiah College of Engineering Placement Report.pdf",
        verificationStatus: "Verified",
      },
      {
        collegeMatch: "GPCET",
        academicYear: "2023-24",
        departmentName: "Overall",
        eligibleStudents: null,
        placedStudents: 316,
        averagePackageLpa: null,
        highestPackageLpa: null,
        sourceUrl: "G. Pullaiah College of Engineering Placement Report.pdf",
        verificationStatus: "Verified",
      }
    );

    const branchAgg = new Map<string, { count: number; packages: number[] }>();
    const recAgg = new Map<string, { count: number; pkg: number | null }>();

    for (const r of rows) {
      const ayRaw = String(r["__EMPTY"] ?? "");
      const branch = String(r["__EMPTY_4"] ?? "").trim().toUpperCase();
      const company = String(r["__EMPTY_5"] ?? "").trim();
      const ctc = parseLpa(r["__EMPTY_6"]);
      if (!branch || branch === "BRANCH") continue;

      let ay = "2025-26";
      if (ayRaw.includes("2024-2025")) ay = "2024-25";
      else if (ayRaw.includes("2023-2024")) ay = "2023-24";

      const bKey = `${ay}::${branch}`;
      const bEntry = branchAgg.get(bKey) ?? { count: 0, packages: [] };
      bEntry.count += 1;
      if (ctc !== null) bEntry.packages.push(ctc);
      branchAgg.set(bKey, bEntry);

      if (company) {
        const rKey = `${ay}::${company}`;
        const rEntry = recAgg.get(rKey) ?? { count: 0, pkg: ctc };
        rEntry.count += 1;
        if (rEntry.pkg === null && ctc !== null) rEntry.pkg = ctc;
        recAgg.set(rKey, rEntry);
      }
    }

    for (const [k, v] of branchAgg.entries()) {
      const [ay, dept] = k.split("::");
      const avgPkg =
        v.packages.length > 0
          ? Number((v.packages.reduce((a, b) => a + b, 0) / v.packages.length).toFixed(2))
          : null;
      const highPkg = v.packages.length > 0 ? Math.max(...v.packages) : null;
      metrics.push({
        collegeMatch: "GPCET",
        academicYear: ay,
        departmentName: dept,
        eligibleStudents: null,
        placedStudents: v.count,
        averagePackageLpa: avgPkg,
        highestPackageLpa: highPkg,
        sourceUrl: "G. Pullaiah College of Engineering Placement Report.pdf (50-record sample)",
        verificationStatus: "Verified",
      });
    }

    for (const [k, v] of recAgg.entries()) {
      const [ay, company] = k.split("::");
      recruiters.push({
        collegeMatch: "GPCET",
        companyName: company,
        academicYear: ay,
        rolesOffered: `${v.count} selection(s) in sample`,
        packageLpa: v.pkg,
        sourceUrl: "G. Pullaiah College of Engineering Placement Report.pdf",
        verificationStatus: "Verified",
      });
    }
  }

  // 3. DRKVSRIT (2022-23 & 2025-26) — STRICTLY aggregate by year & branch, NEVER store student names or roll numbers
  const drkSheet = wb.Sheets["DRKVSRIT (2022-23 & 2025-26)"];
  if (drkSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(drkSheet);
    const yrTotals = new Map<string, { count: number; packages: number[] }>();
    const branchAgg = new Map<string, { count: number; packages: number[] }>();
    const recAgg = new Map<string, { count: number; pkg: number | null }>();

    for (const r of rows) {
      const ayRaw = String(r["__EMPTY"] ?? "").trim();
      const branch = String(r["__EMPTY_4"] ?? "").trim().toUpperCase();
      const company = String(r["__EMPTY_5"] ?? "").trim();
      const rolePkg = String(r["__EMPTY_6"] ?? "");
      if (!ayRaw.includes("AY") || !branch || branch === "BRANCH") continue;

      const ay = ayRaw.replace("AY ", "").trim();
      const ctc = parseLpa(rolePkg);

      const yEntry = yrTotals.get(ay) ?? { count: 0, packages: [] };
      yEntry.count += 1;
      if (ctc !== null) yEntry.packages.push(ctc);
      yrTotals.set(ay, yEntry);

      const bKey = `${ay}::${branch}`;
      const bEntry = branchAgg.get(bKey) ?? { count: 0, packages: [] };
      bEntry.count += 1;
      if (ctc !== null) bEntry.packages.push(ctc);
      branchAgg.set(bKey, bEntry);

      if (company) {
        const rKey = `${ay}::${company}`;
        const rEntry = recAgg.get(rKey) ?? { count: 0, pkg: ctc };
        rEntry.count += 1;
        if (rEntry.pkg === null && ctc !== null) rEntry.pkg = ctc;
        recAgg.set(rKey, rEntry);
      }
    }

    for (const [ay, v] of yrTotals.entries()) {
      const avgPkg =
        v.packages.length > 0
          ? Number((v.packages.reduce((a, b) => a + b, 0) / v.packages.length).toFixed(2))
          : null;
      const highPkg = v.packages.length > 0 ? Math.max(...v.packages) : null;
      metrics.push({
        collegeMatch: "DRKVSRIT",
        academicYear: ay,
        departmentName: "Overall",
        eligibleStudents: null,
        placedStudents: v.count,
        averagePackageLpa: avgPkg,
        highestPackageLpa: highPkg,
        sourceUrl: "Dr. K.V. Subba Reddy Institute of Technology Placement Report.pdf",
        verificationStatus: "Verified",
      });
    }

    for (const [k, v] of branchAgg.entries()) {
      const [ay, dept] = k.split("::");
      const avgPkg =
        v.packages.length > 0
          ? Number((v.packages.reduce((a, b) => a + b, 0) / v.packages.length).toFixed(2))
          : null;
      const highPkg = v.packages.length > 0 ? Math.max(...v.packages) : null;
      metrics.push({
        collegeMatch: "DRKVSRIT",
        academicYear: ay,
        departmentName: dept,
        eligibleStudents: null,
        placedStudents: v.count,
        averagePackageLpa: avgPkg,
        highestPackageLpa: highPkg,
        sourceUrl: "Dr. K.V. Subba Reddy Institute of Technology Placement Report.pdf",
        verificationStatus: "Verified",
      });
    }

    for (const [k, v] of recAgg.entries()) {
      const [ay, company] = k.split("::");
      recruiters.push({
        collegeMatch: "DRKVSRIT",
        companyName: company,
        academicYear: ay,
        rolesOffered: `${v.count} offer(s)`,
        packageLpa: v.pkg,
        sourceUrl: "Dr. K.V. Subba Reddy Institute of Technology Placement Report.pdf",
        verificationStatus: "Verified",
      });
    }
  }

  const summary = { metrics, recruiters };
  fs.writeFileSync(SANITIZED_CACHE, JSON.stringify(summary, null, 2), "utf-8");
  return summary;
}

export async function importRealPlacementDatasets(): Promise<void> {
  const { metrics, recruiters } = buildSanitizedSummaryFromExcel();
  const now = new Date();
  const colleges = await prisma.college.findMany();

  const findCollege = (key: string) => {
    if (key === "GPREC") return colleges.find((c) => c.name.includes("GPREC"));
    if (key === "GPCET") return colleges.find((c) => c.name.includes("GPCET"));
    if (key === "DRKVSRIT") return colleges.find((c) => c.name.includes("Subba Reddy"));
    return undefined;
  };

  for (const key of ["GPREC", "GPCET", "DRKVSRIT"]) {
    const col = findCollege(key);
    if (!col) continue;

    await prisma.placementMetric.deleteMany({ where: { collegeId: col.id } });
    await prisma.recruiter.deleteMany({ where: { collegeId: col.id } });

    const colMetrics = metrics.filter((m) => m.collegeMatch === key);
    if (colMetrics.length > 0) {
      await prisma.placementMetric.createMany({
        data: colMetrics.map((m) => ({
          collegeId: col.id,
          academicYear: m.academicYear,
          departmentName: m.departmentName,
          eligibleStudents: m.eligibleStudents,
          placedStudents: m.placedStudents,
          placementPercentage: null, // Eligible count unavailable -> do not invent %
          averagePackageLpa: m.averagePackageLpa,
          highestPackageLpa: m.highestPackageLpa,
          sourceUrl: m.sourceUrl,
          retrievedAt: now,
          verificationStatus: m.verificationStatus,
          isDemo: false,
        })),
      });
    }

    const colRecruiters = recruiters.filter((r) => r.collegeMatch === key);
    if (colRecruiters.length > 0) {
      await prisma.recruiter.createMany({
        data: colRecruiters.map((r) => ({
          collegeId: col.id,
          companyName: r.companyName,
          academicYear: r.academicYear,
          rolesOffered: r.rolesOffered,
          packageLpa: r.packageLpa,
          sourceUrl: r.sourceUrl,
          retrievedAt: now,
          verificationStatus: r.verificationStatus,
        })),
      });
    }
  }
}

if (require.main === module) {
  importRealPlacementDatasets()
    .then(() => {
      console.log("Imported real aggregated placement datasets (zero student PII).");
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
