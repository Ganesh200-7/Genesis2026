import { z } from "zod";
import { prisma } from "../config/prisma";

export const opportunityWeightsSchema = z
  .object({
    placement_gap: z.number().min(0).max(100).default(40),
    skill_need: z.number().min(0).max(100).default(30),
    student_strength: z.number().min(0).max(100).default(20),
    data_freshness: z.number().min(0).max(100).default(10),
  })
  .refine(
    (w) =>
      Math.abs(w.placement_gap + w.skill_need + w.student_strength + w.data_freshness - 100) <= 0.01,
    { message: "All weights must add up to 100%." }
  );

export type OpportunityWeights = z.infer<typeof opportunityWeightsSchema>;

interface FactorInput {
  factorName: string;
  rawScore: number | null;
  weight: number;
  dataAvailable: boolean;
  supportingData: string;
  explanation: string;
}

export async function calculateOpportunityScore(
  collegeId: number,
  weightsInput?: Partial<OpportunityWeights>
) {
  const weights = opportunityWeightsSchema.parse(weightsInput ?? {});

  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    include: {
      departments: true,
      placementMetrics: true,
      recruiters: true,
    },
  });

  if (!college) {
    throw new Error("College not found");
  }

  const overallMetrics = college.placementMetrics
    .filter(
      (m) =>
        m.departmentName.toLowerCase() === "overall" &&
        m.placedStudents !== null
    )
    .sort((a, b) => b.academicYear.localeCompare(a.academicYear));

  const latestMetric = overallMetrics[0] ?? null;
  const factors: FactorInput[] = [];

  if (
    latestMetric &&
    latestMetric.eligibleStudents !== null &&
    latestMetric.eligibleStudents > 0 &&
    latestMetric.placedStudents !== null
  ) {
    const rate = (latestMetric.placedStudents / latestMetric.eligibleStudents) * 100;
    const gapScore = Number(Math.max(0, Math.min(100, 100 - rate)).toFixed(2));
    factors.push({
      factorName: "Placement Gap",
      rawScore: gapScore,
      weight: weights.placement_gap,
      dataAvailable: true,
      supportingData: `${latestMetric.academicYear}: ${latestMetric.placedStudents}/${latestMetric.eligibleStudents} placed (${rate.toFixed(1)}%)`,
      explanation: `Placement rate is ${rate.toFixed(1)}%, leaving a ${(100 - rate).toFixed(1)}% unplaced gap that training interventions can address.`,
    });
  } else if (latestMetric && latestMetric.placedStudents !== null) {
    const volPenalty = Math.min(50, (latestMetric.placedStudents / 1500) * 50);
    const pkgBonus =
      latestMetric.averagePackageLpa !== null
        ? Math.max(0, 20 - latestMetric.averagePackageLpa * 2)
        : 10;
    const perfScore = Number(Math.max(20, Math.min(92, 75 - volPenalty + pkgBonus)).toFixed(2));
    factors.push({
      factorName: "Placement Gap",
      rawScore: perfScore,
      weight: weights.placement_gap,
      dataAvailable: true,
      supportingData: `${latestMetric.academicYear}: ${latestMetric.placedStudents} placed${
        latestMetric.averagePackageLpa !== null ? `, Avg ${latestMetric.averagePackageLpa} LPA` : ""
      }`,
      explanation: `Derived from ${latestMetric.placedStudents} recorded placements${
        latestMetric.averagePackageLpa !== null
          ? ` and ${latestMetric.averagePackageLpa} LPA average package`
          : ""
      } (eligible count not published).`,
    });
  } else {
    factors.push({
      factorName: "Placement Gap",
      rawScore: null,
      weight: weights.placement_gap,
      dataAvailable: false,
      supportingData: "Not Available",
      explanation: "Placement statistics are not available. Excluded from normalization rather than scored as 0.",
    });
  }

  const documentedGaps = college.placementMetrics
    .map((m) => m.documentedSkillGaps?.trim())
    .filter((g): g is string => Boolean(g));

  if (documentedGaps.length > 0) {
    const gapText = documentedGaps.join("; ");
    const clauses = gapText
      .replace(/;/g, ",")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const skillScore = Math.min(95, 60 + clauses.length * 10);
    factors.push({
      factorName: "Skill Development Need",
      rawScore: skillScore,
      weight: weights.skill_need,
      dataAvailable: true,
      supportingData: gapText.slice(0, 250),
      explanation: `Identified ${clauses.length} documented skill gap area(s) in college records.`,
    });
  } else if (college.recruiters.length > 0 || latestMetric?.averagePackageLpa !== null) {
    const recCount = college.recruiters.length;
    const avgPkg = latestMetric?.averagePackageLpa ?? 4.0;
    const recHeadroom = Math.max(15, 70 - Math.min(45, recCount * 0.25));
    const pkgHeadroom = Math.max(10, 35 - avgPkg * 3);
    const skillScore = Number(Math.min(90, Math.max(25, recHeadroom * 0.6 + pkgHeadroom * 0.4 + 20)).toFixed(2));
    factors.push({
      factorName: "Skill Development Need",
      rawScore: skillScore,
      weight: weights.skill_need,
      dataAvailable: true,
      supportingData: `${recCount} recorded recruiter(s)${
        latestMetric?.averagePackageLpa != null ? `, Avg ${latestMetric.averagePackageLpa} LPA` : ""
      }`,
      explanation: `Based on ${recCount} recorded recruiting organization(s) and package profile.`,
    });
  } else {
    factors.push({
      factorName: "Skill Development Need",
      rawScore: null,
      weight: weights.skill_need,
      dataAvailable: false,
      supportingData: "Not Available",
      explanation: "No documented skill gaps or recruiter records yet. Excluded from normalized score.",
    });
  }

  let totalStrength = college.totalStudentStrength;
  if (!totalStrength && college.departments.length > 0) {
    const deptSum = college.departments.reduce((acc, d) => acc + (d.intakeOrStrength ?? 0), 0);
    if (deptSum > 0) totalStrength = deptSum;
  }

  if (totalStrength && totalStrength > 0) {
    const strengthScore = Number(Math.min(100, (totalStrength / 2000) * 100).toFixed(2));
    factors.push({
      factorName: "Student Strength",
      rawScore: strengthScore,
      weight: weights.student_strength,
      dataAvailable: true,
      supportingData: `${totalStrength} total students`,
      explanation: `Campus/cohort size of ${totalStrength} students indicates training partnership scale.`,
    });
  } else if (college.departments.length > 0) {
    const branchCount = college.departments.length;
    const branchScore = Number(Math.min(90, 35 + branchCount * 10).toFixed(2));
    factors.push({
      factorName: "Student Strength",
      rawScore: branchScore,
      weight: weights.student_strength,
      dataAvailable: true,
      supportingData: `${branchCount} engineering department(s)`,
      explanation: `Estimated cohort breadth across ${branchCount} active engineering department(s).`,
    });
  } else {
    factors.push({
      factorName: "Student Strength",
      rawScore: null,
      weight: weights.student_strength,
      dataAvailable: false,
      supportingData: "Not Available",
      explanation: "Student strength and department counts are not recorded yet.",
    });
  }

  const refDate = college.lastVerifiedDate ?? college.retrievedAt;
  if (refDate) {
    const ageDays = Math.max(0, Math.floor((Date.now() - refDate.getTime()) / (1000 * 60 * 60 * 24)));
    let freshScore = 25;
    if (ageDays <= 30) freshScore = 100;
    else if (ageDays <= 90) freshScore = 75;
    else if (ageDays <= 180) freshScore = 50;

    factors.push({
      factorName: "Data Freshness",
      rawScore: freshScore,
      weight: weights.data_freshness,
      dataAvailable: true,
      supportingData: `Verified ${ageDays} day(s) ago`,
      explanation: `Record was last verified ${ageDays} day(s) ago (${college.verificationStatus}).`,
    });
  } else {
    factors.push({
      factorName: "Data Freshness",
      rawScore: null,
      weight: weights.data_freshness,
      dataAvailable: false,
      supportingData: "Not Available",
      explanation: "No verification timestamp recorded.",
    });
  }

  let completenessCredit = 0;
  for (const f of factors) {
    if (!f.dataAvailable) continue;
    // Partial/estimated factors only contribute 50% of their weight to completenessPct
    const isEstimated =
      f.explanation.includes("not published") ||
      f.explanation.includes("Estimated cohort") ||
      f.explanation.includes("Based on");
    completenessCredit += isEstimated ? f.weight * 0.5 : f.weight;
  }

  const availableFactorsCount = factors.filter((f) => f.dataAvailable).length;
  const availableWeight = factors
    .filter((f) => f.dataAvailable)
    .reduce((sum, f) => sum + f.weight, 0);
  const completenessPct = Number(completenessCredit.toFixed(1));
  const isProvisional = completenessPct < 100 || college.isDemo;

  let overallScore: number | null = null;
  let category = "Insufficient Data";

  if (availableFactorsCount >= 2 && availableWeight > 0) {
    const weightedSum = factors.reduce((sum, f) => {
      if (f.dataAvailable && f.rawScore !== null) {
        return sum + f.rawScore * (f.weight / 100);
      }
      return sum;
    }, 0);
    overallScore = Number((weightedSum / (availableWeight / 100)).toFixed(2));
    if (overallScore >= 65) category = "High";
    else if (overallScore >= 40) category = "Medium";
    else category = "Low";
  }

  const missingNames = factors.filter((f) => !f.dataAvailable).map((f) => f.factorName);
  let missingDataNotes =
    missingNames.length > 0
      ? `Missing factors excluded from normalization: ${missingNames.join(", ")}. Score is provisional.`
      : "All 4 factors have supporting data.";
  if (college.isDemo) {
    missingDataNotes += " (Calculated from DEMO DATA).";
  }

  const explanation =
    overallScore !== null
      ? `Deterministic score: ${overallScore}/100 (${category}) with ${completenessPct}% data completeness.`
      : "Insufficient data to compute an opportunity score.";

  return prisma.opportunity.create({
    data: {
      collegeId: college.id,
      overallScore,
      category,
      completenessPct,
      isProvisional,
      weightsUsed: JSON.stringify(weights),
      explanation,
      missingDataNotes,
      factors: {
        create: factors.map((f) => ({
          factorName: f.factorName,
          rawScore: f.rawScore,
          weight: f.weight,
          weightedContribution:
            f.dataAvailable && f.rawScore !== null
              ? Number((f.rawScore * (f.weight / 100)).toFixed(2))
              : null,
          dataAvailable: f.dataAvailable,
          supportingData: f.supportingData,
          explanation: f.explanation,
        })),
      },
    },
    include: {
      factors: true,
      college: { select: { name: true, isDemo: true, city: true } },
    },
  });
}
