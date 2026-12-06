import { Response } from "express";
import { prisma } from "../config/prisma";
import { AuthRequest } from "../middleware/auth";

export async function getDashboardStats(_req: AuthRequest, res: Response) {
  const colleges = await prisma.college.findMany({
    include: {
      placementMetrics: true,
      departments: true,
      opportunities: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  const totalColleges = colleges.length;
  const verifiedColleges = colleges.filter((c) => c.verificationStatus === "Verified").length;

  const rates: number[] = [];
  const placedCounts: number[] = [];
  const placementComparison: Array<{
    name: string;
    placement_rate: number | null;
    placed_students: number | null;
    is_demo: boolean;
  }> = [];
  const oppComparison: Array<{ name: string; score: number | null; category: string }> = [];
  let highOppCount = 0;

  for (const c of colleges) {
    const overall = c.placementMetrics
      .filter((m) => m.departmentName.toLowerCase() === "overall")
      .sort((a, b) => b.academicYear.localeCompare(a.academicYear))[0];

    const rate =
      overall &&
      overall.eligibleStudents !== null &&
      overall.eligibleStudents > 0 &&
      overall.placedStudents !== null
        ? Number(((overall.placedStudents / overall.eligibleStudents) * 100).toFixed(1))
        : overall?.placementPercentage ?? null;

    if (rate !== null) rates.push(rate);
    if (overall?.placedStudents !== null && overall?.placedStudents !== undefined) {
      placedCounts.push(overall.placedStudents);
    }

    const shortName = c.name
      .replace(/G\. Pullaiah College of Engineering & Technology \(GPCET\)/i, "GPCET")
      .replace(/G\. Pulla Reddy Engineering College \(GPREC\)/i, "GPREC")
      .replace(/Ashoka Women's Engineering College/i, "Ashoka Women's")
      .replace(/Rajeev Gandhi Memorial College of Engineering & Technology \(RGM\)/i, "RGM")
      .replace(/Dr\. K\. V\. Subba Reddy Institute of Technology/i, "KVSRIT")
      .slice(0, 22);

    placementComparison.push({
      name: shortName,
      placement_rate: rate,
      placed_students: overall?.placedStudents ?? null,
      is_demo: c.isDemo,
    });

    const latestOpp = c.opportunities[0];
    if (latestOpp) {
      if (latestOpp.category === "High") highOppCount += 1;
      oppComparison.push({
        name: shortName,
        score: latestOpp.overallScore,
        category: latestOpp.category,
      });
    }
  }

  const avgPlacementRate =
    rates.length > 0 ? Number((rates.reduce((a, b) => a + b, 0) / rates.length).toFixed(1)) : null;
  const avgPlacedPerCollege =
    placedCounts.length > 0
      ? Math.round(placedCounts.reduce((a, b) => a + b, 0) / placedCounts.length)
      : null;

  const [proposalsGenerated, pendingFollowups, pendingApprovals] = await Promise.all([
    prisma.proposal.count(),
    prisma.followUpTask.count({ where: { status: "Pending" } }),
    prisma.outreachMessage.count({ where: { approvalStatus: "Pending Approval" } }),
  ]);

  const locCounts = new Map<string, number>();
  const branchCounts = new Map<string, number>();
  for (const c of colleges) {
    const loc = `${c.city}, ${c.district}`;
    locCounts.set(loc, (locCounts.get(loc) ?? 0) + 1);
    for (const d of c.departments) {
      branchCounts.set(d.departmentName, (branchCounts.get(d.departmentName) ?? 0) + 1);
    }
  }

  res.json({
    summary: {
      total_colleges: totalColleges,
      verified_colleges: verifiedColleges,
      average_placement_rate: avgPlacementRate,
      average_placed_per_college: avgPlacedPerCollege,
      high_opportunity_colleges: highOppCount,
      proposals_generated: proposalsGenerated,
      pending_followups: pendingFollowups,
      pending_approvals: pendingApprovals,
    },
    charts: {
      location_distribution: Array.from(locCounts.entries()).map(([location, count]) => ({
        location,
        count,
      })),
      placement_comparison: placementComparison,
      opportunity_comparison: oppComparison,
      branch_distribution: Array.from(branchCounts.entries())
        .map(([branch, count]) => ({ branch, count }))
        .slice(0, 10),
    },
  });
}

export async function getDashboardActivity(_req: AuthRequest, res: Response) {
  const [recentColleges, recentProposals, upcomingFollowups, pendingApprovals, recentLogs] =
    await Promise.all([
      prisma.college.findMany({ orderBy: { updatedAt: "desc" }, take: 5 }),
      prisma.proposal.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { college: { select: { name: true } } },
      }),
      prisma.followUpTask.findMany({
        where: { status: "Pending" },
        orderBy: { dueDate: "asc" },
        take: 5,
        include: { college: { select: { name: true } } },
      }),
      prisma.outreachMessage.findMany({
        where: { approvalStatus: "Pending Approval" },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { college: { select: { name: true } } },
      }),
      prisma.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
    ]);

  res.json({
    recent_colleges: recentColleges,
    recent_proposals: recentProposals,
    upcoming_followups: upcomingFollowups,
    pending_approvals: pendingApprovals,
    recent_logs: recentLogs,
  });
}
