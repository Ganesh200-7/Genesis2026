import pdf from "pdf-parse";
import { prisma } from "../config/prisma";

const GPREC_PDFS = [
  { ay: "2024-25", url: "https://www.gprec.ac.in/placementdetails/2025-placements.pdf" },
  { ay: "2023-24", url: "https://www.gprec.ac.in/placementdetails/2024-placements.pdf" },
  { ay: "2022-23", url: "https://www.gprec.ac.in/placementdetails/2023-Placemets.pdf" },
  { ay: "2021-22", url: "https://www.gprec.ac.in/placementdetails/2022-Placemets.pdf" },
  { ay: "2020-21", url: "https://www.gprec.ac.in/placementdetails/2021-Placemets.pdf" },
  { ay: "2019-20", url: "https://www.gprec.ac.in/placementdetails/2020-Placemets.pdf" },
];

async function runGprecBranchImport() {
  const gprec = await prisma.college.findFirst({
    where: { name: { contains: "GPREC" } },
  });
  if (!gprec) throw new Error("GPREC not found in database");

  const now = new Date();
  let inserted = 0;

  for (const item of GPREC_PDFS) {
    try {
      const resp = await fetch(item.url, { signal: AbortSignal.timeout(25000) });
      if (!resp.ok) {
        console.log(`Skipped ${item.ay}: HTTP ${resp.status}`);
        continue;
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      const parsed = await pdf(buf);
      const text = parsed.text || "";

      // Match University Serial No pattern (e.g., 219X1A0106) followed by branch code (CE, CSE, ECE, EEE, ME, CSBS, CSM, CSD, CAI, IT)
      // Strictly aggregate branch counts ONLY — never store student names or serial numbers
      const branchCounts = new Map<string, number>();
      const matches = text.matchAll(
        /\b\d{2}9X\d[A-Z]\d{4}\s+(CE|CIVIL|CSE|CSBS|CSM|CSD|CAI|ECE|EEE|MECH|ME|IT)\b/gi
      );
      let totalInPdf = 0;
      for (const m of matches) {
        const branch = m[1].toUpperCase();
        branchCounts.set(branch, (branchCounts.get(branch) ?? 0) + 1);
        totalInPdf += 1;
      }

      if (totalInPdf === 0) {
        console.log(`No branch rows matched in ${item.ay}`);
        continue;
      }

      // Remove existing branch metrics for this year before inserting
      await prisma.placementMetric.deleteMany({
        where: {
          collegeId: gprec.id,
          academicYear: item.ay,
          departmentName: { not: "Overall" },
        },
      });

      // Ensure Overall exists for 2019-20, 2020-21, 2021-22 as well
      const existingOverall = await prisma.placementMetric.findFirst({
        where: { collegeId: gprec.id, academicYear: item.ay, departmentName: "Overall" },
      });
      if (!existingOverall) {
        await prisma.placementMetric.create({
          data: {
            collegeId: gprec.id,
            academicYear: item.ay,
            departmentName: "Overall",
            eligibleStudents: null,
            placedStudents: totalInPdf,
            placementPercentage: null,
            averagePackageLpa: null,
            highestPackageLpa: null,
            sourceUrl: item.url,
            retrievedAt: now,
            verificationStatus: "Verified",
            isDemo: false,
          },
        });
        inserted += 1;
      }

      const branchRows = Array.from(branchCounts.entries()).map(([dept, cnt]) => ({
        collegeId: gprec.id,
        academicYear: item.ay,
        departmentName: dept,
        eligibleStudents: null,
        placedStudents: cnt,
        placementPercentage: null,
        averagePackageLpa: null,
        highestPackageLpa: null,
        sourceUrl: item.url,
        retrievedAt: now,
        verificationStatus: "Verified",
        isDemo: false,
      }));

      await prisma.placementMetric.createMany({ data: branchRows });
      inserted += branchRows.length;
      console.log(`GPREC ${item.ay}: ${totalInPdf} selections across ${branchRows.length} branches`);
    } catch (err) {
      console.log(`Error on ${item.ay}:`, (err as Error).message);
    }
  }

  console.log(`Total GPREC metrics inserted: ${inserted}`);
}

runGprecBranchImport()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
