import { z } from "zod";
import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { generateValidatedJson } from "../services/llmService";
import { researchOfficialWebsiteAndPlacementsWithTavily } from "../services/discoveryService";
import { calculateOpportunityScore } from "../services/scoringService";

export interface AgentStepTrace {
  step: string;
  status: string;
  detail: string;
  sourcesUsed: string[];
  requiresHumanApproval: boolean;
}

const placementAiSchema = z.object({
  performance_summary: z.string(),
  improvement_areas: z.array(z.string()),
  recommended_next_action: z.string(),
});

const recommendationsAiSchema = z.object({
  recommendations: z.array(
    z.object({
      program_name: z.string(),
      target_department: z.string(),
      target_student_group: z.string(),
      suggested_duration: z.string(),
      delivery_mode: z.string(),
      identified_need: z.string(),
      reason: z.string(),
      expected_outcomes: z.string(),
      confidence_level: z.enum(["High", "Medium", "Provisional"]).optional().default("Medium"),
      source_urls: z.array(z.string()).optional().default([]),
    })
  ),
});

const proposalAiSchema = z.object({
  title: z.string(),
  college_introduction: z.string(),
  training_objectives: z.string(),
  proposed_schedule: z.string(),
  commercial_assumptions: z.string(),
  next_steps: z.string(),
});

const outreachAiSchema = z.object({
  subject: z.string().nullable().optional(),
  body: z.string(),
});

export async function runPlacementAnalysisAgent(collegeId: number) {
  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    include: { departments: true, placementMetrics: true, recruiters: true },
  });
  if (!college) throw new Error("College not found");

  const sources = Array.from(
    new Set(
      college.placementMetrics
        .map((m) => m.sourceUrl)
        .filter((s): s is string => Boolean(s))
    )
  );
  if (sources.length === 0 && college.sourceUrl) sources.push(college.sourceUrl);

  const trace: AgentStepTrace[] = [
    {
      step: "Data Retrieval",
      status: "completed",
      detail: `Loaded ${college.placementMetrics.length} placement record(s) for ${college.name}.`,
      sourcesUsed: sources,
      requiresHumanApproval: false,
    },
  ];

  const observedEvidence: string[] = [];
  const dataGaps: string[] = [];
  const possibleSkillGaps: string[] = [];

  if (college.placementMetrics.length === 0) {
    dataGaps.push("No placement metrics recorded for any academic year.");
  } else {
    for (const m of college.placementMetrics) {
      if (m.eligibleStudents !== null && m.placedStudents !== null) {
        if (m.placedStudents > m.eligibleStudents) {
          dataGaps.push(
            `CONFLICTING DATA (${m.academicYear}, ${m.departmentName}): Placed students (${m.placedStudents}) exceeds eligible students (${m.eligibleStudents}).`
          );
        }
        const pct = ((m.placedStudents / Math.max(1, m.eligibleStudents)) * 100).toFixed(1);
        observedEvidence.push(
          `${m.academicYear} (${m.departmentName}): ${m.placedStudents}/${m.eligibleStudents} placed (${pct}%).`
        );
      } else if (m.placedStudents !== null || m.averagePackageLpa !== null) {
        observedEvidence.push(
          `${m.academicYear} (${m.departmentName}): ${m.placedStudents ?? "Not Available"} placed${
            m.averagePackageLpa !== null ? `, Avg ${m.averagePackageLpa} LPA` : ""
          }${m.highestPackageLpa !== null ? `, High ${m.highestPackageLpa} LPA` : ""} (Eligible count: Not Available).`
        );
        dataGaps.push(
          `Eligible student count not published for ${m.academicYear} (${m.departmentName}).`
        );
      } else {
        dataGaps.push(
          `MISSING DATA: Eligible and placed student counts unavailable for ${m.academicYear} (${m.departmentName}).`
        );
      }
      const yearNum = parseInt(m.academicYear.slice(0, 4), 10);
      if (!isNaN(yearNum) && yearNum < new Date().getFullYear() - 2) {
        dataGaps.push(
          `OUTDATED DATA: Placement record for ${m.academicYear} (${m.departmentName}) is over 2 years old.`
        );
      }
      if (m.averagePackageLpa === null) {
        dataGaps.push(
          `Average package not published for ${m.academicYear} (${m.departmentName}).`
        );
      }
      if (m.documentedSkillGaps?.trim()) {
        possibleSkillGaps.push(
          `Observed documented gap (${m.departmentName}, ${m.academicYear}): ${m.documentedSkillGaps}`
        );
      }
    }
  }

  if (!college.totalStudentStrength) dataGaps.push("Total student strength is Not Available.");
  if (college.recruiters.length === 0) dataGaps.push("Verified recruiter list is Not Available.");

  // Enrich with Tavily official website, training, internship, and placement research
  const tavilyResearch = await researchOfficialWebsiteAndPlacementsWithTavily(
    college.name,
    college.district,
    college.state
  );
  const allSources = Array.from(
    new Set([
      ...sources,
      ...tavilyResearch.placementFindings.map((f) => f.url),
    ])
  );

  const compactCollege = {
    name: college.name,
    city: college.city,
    district: college.district,
    state: college.state,
    collegeType: college.collegeType,
    website: college.website ?? "Not Available",
    branches: college.departments.map((d) => d.departmentName),
    placementMetrics: college.placementMetrics.slice(0, 15),
    recruiters: college.recruiters.slice(0, 15).map((r) => ({
      company: r.companyName,
      year: r.academicYear,
      offers: r.rolesOffered,
      packageLpa: r.packageLpa,
    })),
    tavilyFindings: tavilyResearch.placementFindings,
    extractedOfficialPages: tavilyResearch.extractedContent.map((e) => ({
      url: e.url,
      excerpt: e.rawContent.slice(0, 1200),
    })),
  };

  if (env.aiConfigured) {
    const ai = await generateValidatedJson(
      "You are an expert Campus Placement Intelligence Agent. Always provide a meaningful, helpful, AI-generated overview of the college's placement performance using ONLY verified information from the database records, official websites, placement reports, and Tavily sources provided. Even if exact placement percentages, eligible student counts, or salary statistics are unavailable, provide a rich qualitative overview covering recruiters, placement opportunities, branch-wise placements, training, internships, and career prospects useful to students. Never fabricate statistics or facts. Clearly mention when specific numeric information is unavailable. Return JSON with keys: performance_summary (str), improvement_areas (list[str]), recommended_next_action (str).",
      JSON.stringify({ college: compactCollege }),
      placementAiSchema
    );
    if (ai) {
      trace.push({
        step: "Gemini AI Placement & Career Intelligence",
        status: "completed",
        detail: "Generated comprehensive AI placement overview using Gemini + verified DB & Tavily sources.",
        sourcesUsed: allSources,
        requiresHumanApproval: false,
      });
      return {
        collegeId: college.id,
        collegeName: college.name,
        mode: "gemini-live",
        performanceSummary: ai.performance_summary,
        identifiedDataGaps: Array.from(new Set(dataGaps)),
        possibleSkillGaps:
          possibleSkillGaps.length > 0
            ? possibleSkillGaps
            : ["No supporting skill gap evidence recorded yet."],
        improvementAreas: ai.improvement_areas,
        recommendedNextAction: ai.recommended_next_action,
        observedEvidence: observedEvidence.slice(0, 20),
        agentTrace: trace,
      };
    }
  }

  const mode = env.aiConfigured ? "deterministic-fallback" : "demo-fallback";
  let performanceSummary = "";
  let improvementAreas: string[] = [];
  let recommendedNextAction = "";

  if (college.placementMetrics.length === 0) {
    performanceSummary = `Placement data for ${college.name} is currently Not Available. No placement rate or skill gap claims can be made without verified records.`;
    improvementAreas = [
      "Collect official placement reports or AICTE/NIRF disclosures from the college website.",
    ];
    recommendedNextAction =
      "Update placement metrics manually or verify official placement disclosures.";
  } else {
    const overall = college.placementMetrics.find(
      (m) => m.departmentName.toLowerCase() === "overall" && m.placementPercentage !== null
    );
    const rateStr = overall?.placementPercentage
      ? `${overall.placementPercentage.toFixed(1)}%`
      : "partially recorded";
    const demoNote = college.isDemo ? " (based on DEMO DATA)" : "";
    performanceSummary = `${college.name} shows an observed placement rate of ${rateStr}${demoNote}. ${observedEvidence.length} metric record(s) and ${dataGaps.length} data gap(s) were identified.`;
    improvementAreas =
      possibleSkillGaps.length > 0
        ? [
            "Target departments with lower placement conversion using structured technical & aptitude cohorts.",
            "Track recruiter-specific coding and communication benchmarks.",
          ]
        : [
            "Document department-level skill gaps with the Training & Placement Officer before proposing training.",
          ];
    recommendedNextAction =
      possibleSkillGaps.length > 0
        ? "Proceed to Opportunity Scoring and generate evidence-based Training Recommendations."
        : "Request detailed branch-wise placement & skill gap data from the T&P cell.";
  }

  trace.push({
    step: "Deterministic Analysis (Fallback Mode)",
    status: "completed",
    detail: env.aiConfigured
      ? "Ran deterministic fallback analysis."
      : "AI API key not configured; ran deterministic evidence-based analysis.",
    sourcesUsed: sources,
    requiresHumanApproval: false,
  });

  return {
    collegeId: college.id,
    collegeName: college.name,
    mode,
    performanceSummary,
    identifiedDataGaps: Array.from(new Set(dataGaps)),
    possibleSkillGaps:
      possibleSkillGaps.length > 0
        ? possibleSkillGaps
        : ["No documented skill gap evidence available yet (none invented)."],
    improvementAreas,
    recommendedNextAction,
    observedEvidence,
    agentTrace: trace,
  };
}

export async function runTrainingRecommendationAgent(collegeId: number) {
  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    include: { placementMetrics: true, departments: true, recruiters: true, dataSources: true },
  });
  if (!college) throw new Error("College not found");

  const programs = await prisma.trainingProgram.findMany();
  const programMap = new Map(programs.map((p) => [p.name.toLowerCase(), p]));

  const documentedGaps = college.placementMetrics.filter((m) =>
    Boolean(m.documentedSkillGaps?.trim())
  );
  const hasEvidence =
    college.placementMetrics.some(
      (m) => m.placedStudents !== null || m.eligibleStudents !== null || m.averagePackageLpa !== null
    ) ||
    college.recruiters.length > 0 ||
    documentedGaps.length > 0;

  // Use cached Tavily research to enrich evidence without wasting credits
  const tavily = await researchOfficialWebsiteAndPlacementsWithTavily(
    college.name,
    college.district,
    college.state
  );

  const sourceUrls = Array.from(
    new Set([
      ...(college.website ? [college.website] : []),
      ...college.placementMetrics.map((m) => m.sourceUrl).filter((s): s is string => Boolean(s)),
      ...tavily.placementFindings.map((f) => f.url),
    ])
  ).slice(0, 6);

  const trace: AgentStepTrace[] = [
    {
      step: "Evidence & Tavily Research Check",
      status: "completed",
      detail: `Loaded ${college.placementMetrics.length} placement metric(s), ${college.recruiters.length} recruiter(s), and ${tavily.placementFindings.length} Tavily source(s).`,
      sourcesUsed: sourceUrls,
      requiresHumanApproval: false,
    },
  ];

  // Remove previous unedited recommendations before regenerating
  await prisma.trainingRecommendation.deleteMany({
    where: { collegeId, isEdited: false },
  });

  if (!hasEvidence && tavily.placementFindings.length === 0) {
    const rec = await prisma.trainingRecommendation.create({
      data: {
        collegeId,
        programId: null,
        programName: "More information required to make a reliable recommendation.",
        targetDepartment: "All Engineering Departments",
        targetStudentGroup: "Pre-final & Final Year Students",
        suggestedDuration: "To be determined after T&P assessment",
        deliveryMode: "Diagnostic Assessment",
        identifiedNeed: "Placement statistics and documented skill gaps are currently Not Available.",
        reason:
          "More information required to make a reliable recommendation. The system does not invent student weaknesses when supporting evidence is missing.",
        expectedOutcomes:
          "Establish baseline placement readiness metrics before selecting training modules.",
        evidenceStatus: "Insufficient Data",
      },
    });
    return { mode: "insufficient-data", recommendations: [rec], agentTrace: trace };
  }

  let recsPayload: z.input<typeof recommendationsAiSchema>["recommendations"] = [];
  let mode = env.aiConfigured ? "gemini-live" : "evidence-fallback";

  if (env.aiConfigured) {
    const compactContext = {
      name: college.name,
      city: college.city,
      branches: college.departments.map((d) => d.departmentName),
      placementMetrics: college.placementMetrics.slice(0, 15).map((m) => ({
        year: m.academicYear,
        branch: m.departmentName,
        placed: m.placedStudents,
        eligible: m.eligibleStudents,
        avgLpa: m.averagePackageLpa,
        highLpa: m.highestPackageLpa,
        skillGaps: m.documentedSkillGaps,
      })),
      topRecruiters: college.recruiters.slice(0, 12).map((r) => ({
        company: r.companyName,
        year: r.academicYear,
        offers: r.rolesOffered,
        lpa: r.packageLpa,
      })),
      tavilySources: tavily.placementFindings.slice(0, 4),
    };

    const ai = await generateValidatedJson(
      `You are an AI Training Recommendation Agent. Recommend 3 personalized technical/placement training programs ONLY from this catalog: ${programs
        .map((p) => p.name)
        .join(", ")}. Base every recommendation strictly on observed placement metrics, branch distribution, salary packages, recruiters, and Tavily sources. Never invent statistics. Include confidence_level ("High" | "Medium" | "Provisional") and source_urls.`,
      JSON.stringify(compactContext),
      recommendationsAiSchema
    );
    if (ai && ai.recommendations.length > 0) {
      recsPayload = ai.recommendations;
    }
  }

  if (recsPayload.length === 0) {
    mode = "evidence-fallback";
    const branches = college.departments.map((d) => d.departmentName).join(", ") || "CSE, ECE";
    const latestOverall = college.placementMetrics
      .filter((m) => m.departmentName.toLowerCase() === "overall")
      .sort((a, b) => b.academicYear.localeCompare(a.academicYear))[0];
    const pkgNote = latestOverall?.averagePackageLpa
      ? `Observed average package is ${latestOverall.averagePackageLpa} LPA`
      : "Package details partially available";

    recsPayload = [
      {
        program_name: "Data Structures and Algorithms",
        target_department: "CSE, IT, ECE",
        target_student_group: "3rd & Final Year B.Tech",
        suggested_duration: "8 Weeks (80 Hours)",
        delivery_mode: "On-Campus + Online Judge",
        identified_need: `Strengthen product-tier coding readiness across ${branches} (${pkgNote}).`,
        reason: `Observed placement records (${latestOverall?.placedStudents ?? "N/A"} placed in ${latestOverall?.academicYear ?? "latest cycle"}) show opportunity to expand high-CTC software offers.`,
        expected_outcomes: "Improved coding round conversion for tier-1 IT and product recruiters.",
        confidence_level: "Medium",
        source_urls: sourceUrls,
      },
      {
        program_name: "Interview Preparation",
        target_department: branches,
        target_student_group: "Final Year Eligible Cohort",
        suggested_duration: "4 Weeks (40 Hours)",
        delivery_mode: "Mock Interviews + Coaching",
        identified_need: "Bridge technical & HR interview conversion across mass and core recruiters.",
        reason: `Aligned with ${college.recruiters.length} recorded recruiting organization(s) visiting ${college.name}.`,
        expected_outcomes: "Higher offer-to-interview conversion across campus drives.",
        confidence_level: "Medium",
        source_urls: sourceUrls,
      },
    ];
  }

  const saved = [];
  for (const item of recsPayload) {
    const prog = programMap.get(item.program_name.toLowerCase());
    const urls = (item.source_urls && item.source_urls.length > 0 ? item.source_urls : sourceUrls).slice(0, 3);
    const conf = item.confidence_level || "Medium";
    const reasonWithSources = urls.length > 0 ? `${item.reason}\nSources: ${urls.join(", ")}` : item.reason;

    const created = await prisma.trainingRecommendation.create({
      data: {
        collegeId,
        programId: prog?.id ?? null,
        programName: item.program_name,
        targetDepartment: item.target_department,
        targetStudentGroup: item.target_student_group,
        suggestedDuration: item.suggested_duration,
        deliveryMode: item.delivery_mode,
        identifiedNeed: item.identified_need,
        reason: reasonWithSources,
        expectedOutcomes: item.expected_outcomes,
        evidenceStatus: `Confidence: ${conf}`,
      },
    });
    saved.push(created);
  }

  trace.push({
    step: "Program Matching & Persistence",
    status: "completed",
    detail: `Generated ${saved.length} personalized training recommendation(s) (${mode}).`,
    sourcesUsed: sourceUrls,
    requiresHumanApproval: false,
  });

  return { mode, recommendations: saved, agentTrace: trace };
}

export async function runProposalGenerationAgent(collegeId: number) {
  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    include: { placementMetrics: true, recommendations: true },
  });
  if (!college) throw new Error("College not found");

  const existingCount = await prisma.proposal.count({ where: { collegeId } });
  const version = existingCount + 1;

  const overall = college.placementMetrics
    .filter((m) => m.departmentName.toLowerCase() === "overall" && m.placementPercentage !== null)
    .sort((a, b) => b.academicYear.localeCompare(a.academicYear))[0];

  const demoBanner = college.isDemo ? "[DEMO DATA] " : "";
  const placementOverview = overall
    ? `${demoBanner}In ${overall.academicYear}, ${overall.placedStudents} out of ${overall.eligibleStudents} eligible students were placed (${overall.placementPercentage?.toFixed(1)}%).`
    : "Official placement statistics are currently Not Available in our verified records. Baseline metrics will be confirmed jointly with the Training & Placement Office.";

  const recs = college.recommendations;
  const recDetails =
    recs.length > 0
      ? recs
          .map(
            (r) =>
              `- ${r.programName} (${r.targetDepartment}, ${r.suggestedDuration}): ${r.reason}`
          )
          .join("\n")
      : "- Preliminary Skill & Placement Readiness Assessment (pending verified college metrics).";

  let generatedBy = "demo-fallback";
  let aiSections: z.infer<typeof proposalAiSchema> | null = null;
  if (env.aiConfigured) {
    aiSections = await generateValidatedJson(
      "You are a Campus Partnership Proposal Generation Agent. Never invent placement statistics. Use placeholders like [TBD - Commercial Fee] for unknown commercial terms.",
      JSON.stringify({ college, recDetails }),
      proposalAiSchema
    );
    if (aiSections) generatedBy = "ai-live";
  }

  return prisma.proposal.create({
    data: {
      collegeId,
      version,
      title:
        aiSections?.title ??
        `${demoBanner}Campus Training & Placement Partnership Proposal — ${college.name} (v${version})`,
      collegeIntroduction:
        aiSections?.college_introduction ??
        `${college.name} located in ${college.city}, ${college.district}, ${college.state} (${college.collegeType}) is a key engineering institution in the region.`,
      placementOverview,
      trainingRequirements:
        "Proposed focus areas based on available evidence (subject to T&P validation):\n" +
        (recs.length > 0
          ? recs.map((r) => `- ${r.identifiedNeed}`).join("\n")
          : "- Joint discovery with T&P cell to confirm branch-wise skill gaps."),
      recommendedPrograms: recDetails,
      trainingObjectives:
        aiSections?.training_objectives ??
        "1. Strengthen core programming, problem-solving, and database fundamentals.\n2. Improve technical and HR interview conversion for eligible final-year students.\n3. Provide measurable pre- and post-training assessment scorecards.",
      courseDuration:
        recs.length > 0
          ? Array.from(new Set(recs.map((r) => r.suggestedDuration))).join(" / ")
          : "4–8 Weeks (Modular)",
      deliveryMethod:
        recs.length > 0
          ? Array.from(new Set(recs.map((r) => r.deliveryMode))).join(" / ")
          : "Hybrid (On-Campus Workshops + Online Practice Labs)",
      expectedOutcomes:
        recs.length > 0
          ? recs.map((r) => `- ${r.programName}: ${r.expectedOutcomes}`).join("\n")
          : "- Clear baseline skill diagnostic and cohort readiness report.",
      proposedSchedule:
        aiSections?.proposed_schedule ??
        "Week 1: Baseline Diagnostic & Batch Segmentation\nWeeks 2–6: Core Technical & Aptitude Modules\nWeeks 7–8: Mock Drives, Assessments & Readiness Sign-off",
      commercialAssumptions:
        aiSections?.commercial_assumptions ??
        "[ASSUMPTION] Batch size: [TBD, e.g., 60–120 students per batch].\n[ASSUMPTION] Per-student / per-batch fee: [TBD - Commercial Quote Pending].\n[ASSUMPTION] Campus lab & projector infrastructure provided by the college.",
      nextSteps:
        aiSections?.next_steps ??
        "1. Internal review and human approval of this draft proposal.\n2. Schedule a 30-minute alignment call with the Principal / T&P Officer.\n3. Finalize batch schedule, commercial terms, and MoU.",
      status: "Draft",
      generatedBy,
    },
    include: { college: { select: { name: true } } },
  });
}

export async function runOutreachDraftingAgent(params: {
  collegeId: number;
  channel: "email" | "whatsapp" | "call_script";
  proposalId?: number | null;
}) {
  const college = await prisma.college.findUnique({
    where: { id: params.collegeId },
    include: { recommendations: true },
  });
  if (!college) throw new Error("College not found");

  const proposal = params.proposalId
    ? await prisma.proposal.findUnique({ where: { id: params.proposalId } })
    : null;

  const recSummary =
    college.recommendations.length > 0
      ? college.recommendations
          .slice(0, 3)
          .map((r) => r.programName)
          .join(", ")
      : "campus placement readiness & technical upskilling";
  const demoTag = college.isDemo ? "[DEMO DATA] " : "";

  let subject: string | null = null;
  let body = "";

  if (env.aiConfigured) {
    const ai = await generateValidatedJson(
      `Draft a professional, concise ${params.channel} outreach message for a college T&P Officer. Never invent placement statistics.`,
      JSON.stringify({
        collegeName: college.name,
        city: college.city,
        state: college.state,
        recSummary,
        proposalTitle: proposal?.title ?? "N/A",
      }),
      outreachAiSchema
    );
    if (ai) {
      subject = ai.subject ?? null;
      body = ai.body;
    }
  }

  if (!body) {
    if (params.channel === "email") {
      subject = `${demoTag}Campus Placement & Technical Training Partnership — ${college.name}`;
      body = `Dear Training & Placement Officer,\n\nGreetings from Campus Intelligence.\n\nWe have been researching engineering institutions in ${college.city}, ${college.state}, and would value the opportunity to collaborate with ${college.name} on student placement readiness.\n\nBased on our initial review, we have prepared a tailored draft covering ${recSummary}. We would be glad to share our proposal and customize it to your upcoming placement calendar.\n\nCould we schedule a brief 20-minute introductory call this week?\n\nWarm regards,\nPartnership Team\nCampus Intelligence`;
    } else if (params.channel === "whatsapp") {
      body = `${demoTag}Hello Sir/Madam, greetings from Campus Intelligence! We work with engineering colleges in ${college.city} on ${recSummary}. We've prepared a short partnership note for ${college.name}. May we share the proposal or schedule a quick 15-min call with your T&P team?`;
    } else {
      subject = `Call Script — ${college.name}`;
      body = `1. Opening: Hello, I'm calling from Campus Intelligence regarding placement training for ${college.name} in ${college.city}.\n2. Context: We specialize in structured cohorts (${recSummary}) aligned with campus drive calendars.\n3. Discovery Question: Which branches or skill areas is your T&P cell prioritizing this semester?\n4. Next Step: Request a 20-minute meeting to walk through our tailored proposal.`;
    }
  }

  return prisma.outreachMessage.create({
    data: {
      collegeId: college.id,
      proposalId: proposal?.id ?? null,
      channel: params.channel,
      subject,
      body,
      approvalStatus: "Pending Approval",
      externalSendEnabled: false,
    },
    include: { college: { select: { name: true } } },
  });
}

const assistantAiSchema = z.object({
  answer: z.string(),
  observed_facts: z.array(z.string()),
  suggested_actions: z.array(z.string()),
});

export async function runCentralAgentAssistant(params: {
  collegeId: number;
  question: string;
}) {
  const college = await prisma.college.findUnique({
    where: { id: params.collegeId },
    include: {
      departments: true,
      contacts: true,
      placementMetrics: { orderBy: { academicYear: "desc" } },
      recruiters: { take: 25 },
      dataSources: true,
      opportunities: { orderBy: { createdAt: "desc" }, take: 1, include: { factors: true } },
      recommendations: true,
      proposals: { orderBy: { version: "desc" }, take: 1 },
      crmRecords: { take: 1 },
    },
  });

  if (!college) throw new Error("College not found");

  const sources = Array.from(
    new Set([
      ...(college.sourceUrl ? [college.sourceUrl] : []),
      ...college.dataSources.map((d) => d.sourceUrl).filter(Boolean),
      ...college.placementMetrics.map((m) => m.sourceUrl).filter((s): s is string => Boolean(s)),
      ...college.contacts.map((c) => c.sourceUrl).filter((s): s is string => Boolean(s)),
    ])
  );

  // Sanitized context (no student names or roll numbers ever exist in DB)
  const overallMetrics = college.placementMetrics
    .filter((m) => m.departmentName.toLowerCase() === "overall")
    .slice(0, 6)
    .map((m) => ({
      year: m.academicYear,
      eligible: m.eligibleStudents ?? "Not Available",
      placed: m.placedStudents ?? "Not Available",
      rate: m.placementPercentage ?? "Not Available",
      avgLpa: m.averagePackageLpa ?? "Not Available",
      highLpa: m.highestPackageLpa ?? "Not Available",
    }));

  const latestOpp = college.opportunities[0] ?? null;

  // Enrich with cached Tavily official research if asked about placements/recruiters/web
  const qLower = params.question.toLowerCase();
  const needsWeb =
    qLower.includes("web") ||
    qLower.includes("latest") ||
    qLower.includes("placement") ||
    qLower.includes("recruiter") ||
    qLower.includes("research");
  const tavily = needsWeb
    ? await researchOfficialWebsiteAndPlacementsWithTavily(
        college.name,
        college.district,
        college.state
      )
    : null;

  const allSources = Array.from(
    new Set([
      ...sources,
      ...(tavily?.placementFindings.map((f) => f.url) ?? []),
    ])
  );

  if (env.aiConfigured) {
    const ai = await generateValidatedJson(
      "You are the Campus Partnership Intelligence Agent. Answer the user's question ONLY using the verified college records and Tavily research provided. Support questions about placement summaries, recruiters, opportunity scores (explain factor weights and completeness), training needs, and official contacts (Placement Officer / Principal emails & phones). Never invent statistics or contacts. If data is missing, state 'Not Available'. Return JSON with keys: answer (str), observed_facts (string[]), suggested_actions (string[]).",
      JSON.stringify({
        question: params.question,
        college: {
          name: college.name,
          city: college.city,
          district: college.district,
          state: college.state,
          type: college.collegeType,
          website: college.website ?? "Not Available",
          branches: college.departments.map((d) => d.departmentName),
          contacts: college.contacts.map((c) => ({
            type: c.contactType,
            email: c.email,
            alternateEmail: c.alternateEmail,
            phone: c.phone,
            officePhone: c.officePhone,
            sourceUrl: c.sourceUrl,
          })),
          overallMetrics,
          sampleRecruiters: college.recruiters.slice(0, 15).map((r) => ({
            company: r.companyName,
            year: r.academicYear,
            offers: r.rolesOffered,
            packageLpa: r.packageLpa,
          })),
          opportunityScore: latestOpp
            ? {
                score: latestOpp.overallScore,
                category: latestOpp.category,
                completeness: latestOpp.completenessPct,
                isProvisional: latestOpp.isProvisional,
                factors: latestOpp.factors.map((f) => ({
                  factor: f.factorName,
                  score: f.rawScore,
                  weight: f.weight,
                  explanation: f.explanation,
                })),
              }
            : "Not Calculated Yet",
          recommendations: college.recommendations.map((r) => ({
            program: r.programName,
            department: r.targetDepartment,
            duration: r.suggestedDuration,
            need: r.identifiedNeed,
          })),
          crmStage: college.crmRecords[0]?.stage ?? "Not Started",
          tavilyResearch: tavily?.placementFindings.slice(0, 3) ?? [],
        },
      }),
      assistantAiSchema
    );

    if (ai) {
      return {
        collegeId: college.id,
        collegeName: college.name,
        mode: "gemini-live",
        answer: ai.answer,
        observedFacts: ai.observed_facts,
        suggestedActions: ai.suggested_actions,
        sources: allSources,
      };
    }
  }

  // Question-aware fallback when Gemini quota is reached
  const latest = overallMetrics[0];
  const contactSummary =
    college.contacts.length > 0
      ? college.contacts
          .map(
            (c) =>
              `${c.contactType}: ${c.email || "Email N/A"} | ${c.phone || "Phone N/A"}${
                c.officePhone ? ` | Office: ${c.officePhone}` : ""
              }`
          )
          .join("; ")
      : "No verified contacts recorded.";

  const facts: string[] = [
    `Location: ${college.city}, ${college.district}, ${college.state} (${college.collegeType}).`,
    `Official Contacts: ${contactSummary}`,
    latest
      ? `Latest Placement (${latest.year}): ${latest.placed} placed (Eligible: ${latest.eligible}, Avg: ${latest.avgLpa} LPA, High: ${latest.highLpa} LPA).`
      : "Placement Metrics: Not Available.",
    `Recruiters recorded: ${college.recruiters.length} (${college.recruiters.slice(0, 5).map((r) => r.companyName).join(", ") || "None"}).`,
    latestOpp
      ? `Opportunity Score: ${latestOpp.overallScore ?? "Insufficient Data"} (${latestOpp.category}, ${latestOpp.completenessPct}% completeness).`
      : "Opportunity Score: Not calculated yet.",
    `Training Recommendations: ${college.recommendations.map((r) => r.programName).join(", ") || "None generated yet"}.`,
  ];

  return {
    collegeId: college.id,
    collegeName: college.name,
    mode: "evidence-fallback",
    answer: `Verified records for ${college.name}: ${facts.join(" ")}`,
    observedFacts: facts,
    suggestedActions: [
      latestOpp ? "Review factor breakdown in Opportunity Scoring." : "Run Opportunity Scoring for this college.",
      college.recommendations.length > 0
        ? "Generate or review Partnership Proposal."
        : "Generate Training Recommendations.",
    ],
    sources: allSources,
  };
}

const tavilyExtractionSchema = z.object({
  summary: z.string(),
  detected_gaps_or_conflicts: z.array(z.string()),
  extracted_recruiters: z.array(z.string()),
  source_urls: z.array(z.string()),
});

export async function runFullAgentPipeline(collegeId: number) {
  const college = await prisma.college.findUnique({ where: { id: collegeId } });
  if (!college) throw new Error("College not found");

  const trace: AgentStepTrace[] = [];

  // 1. Tavily Search + Extract
  const research = await researchOfficialWebsiteAndPlacementsWithTavily(
    college.name,
    college.district,
    college.state
  );
  trace.push({
    step: "1. Tavily Search & Extract",
    status: "completed",
    detail: `Found ${research.placementFindings.length} source(s), extracted ${research.extractedContent.length} official page(s)${research.cached ? " (from cache)" : ""}.`,
    sourcesUsed: research.placementFindings.map((f) => f.url),
    requiresHumanApproval: false,
  });

  // 2. Gemini Intelligence Engine analyzes Tavily retrieved content
  let geminiExtraction: z.infer<typeof tavilyExtractionSchema> | null = null;
  if (env.aiConfigured && (research.placementFindings.length > 0 || research.extractedContent.length > 0)) {
    geminiExtraction = await generateValidatedJson(
      "You are the Gemini Intelligence Engine. Analyze the Tavily web & document content below for this college. Extract ONLY facts explicitly present in the text. Never invent placement figures, contacts, or emails. Retain original source_urls. Return JSON: { summary, detected_gaps_or_conflicts, extracted_recruiters, source_urls }.",
      JSON.stringify({
        collegeName: college.name,
        findings: research.placementFindings,
        extractedPages: research.extractedContent,
      }),
      tavilyExtractionSchema
    );
  }

  if (geminiExtraction && research.placementFindings[0]?.url) {
    await prisma.dataSource.create({
      data: {
        collegeId: college.id,
        fieldName: "Tavily + Gemini Research Summary",
        fieldValue: geminiExtraction.summary.slice(0, 500),
        sourceName: research.placementFindings[0].domainType,
        sourceUrl: geminiExtraction.source_urls[0] || research.placementFindings[0].url,
        retrievedAt: new Date(),
        verificationStatus:
          research.placementFindings[0].domainType === "Official Domain"
            ? "Verified"
            : "Verification Pending",
      },
    });
  }

  trace.push({
    step: "2. Gemini Research Extraction & Validation",
    status: "completed",
    detail: geminiExtraction
      ? `Gemini extracted structured insights from ${research.placementFindings.length} Tavily source(s) (Zod-validated).`
      : "Ran deterministic validation on existing verified database records.",
    sourcesUsed: geminiExtraction?.source_urls ?? research.placementFindings.map((f) => f.url),
    requiresHumanApproval: false,
  });

  // 3. Placement Analysis
  const analysis = await runPlacementAnalysisAgent(collegeId);
  trace.push({
    step: "3. Placement Analysis",
    status: "completed",
    detail: analysis.performanceSummary,
    sourcesUsed: [],
    requiresHumanApproval: false,
  });

  // 4. Explainable Opportunity Scoring
  const opportunity = await calculateOpportunityScore(collegeId, {});
  trace.push({
    step: "4. Explainable Opportunity Scoring",
    status: "completed",
    detail: `Score: ${opportunity.overallScore ?? "Insufficient Data"} (${opportunity.category}, ${opportunity.completenessPct}% completeness).`,
    sourcesUsed: [],
    requiresHumanApproval: false,
  });

  // 5. Training Recommendations
  const recs = await runTrainingRecommendationAgent(collegeId);
  trace.push({
    step: "5. Training Recommendations",
    status: "completed",
    detail: `Generated ${recs.recommendations.length} recommendation(s) (${recs.mode}).`,
    sourcesUsed: [],
    requiresHumanApproval: false,
  });

  // 6. Personalized Proposal & Outreach Email Draft (Pending Approval)
  const proposal = await runProposalGenerationAgent(collegeId);
  const emailDraft = await runOutreachDraftingAgent({
    collegeId,
    proposalId: proposal.id,
    channel: "email",
  });
  trace.push({
    step: "6. Proposal & Outreach Draft (Human Approval Required)",
    status: "completed",
    detail: `Created editable proposal v${proposal.version} and email draft #${emailDraft.id} (Pending Approval).`,
    sourcesUsed: [],
    requiresHumanApproval: true,
  });

  return {
    collegeId: college.id,
    collegeName: college.name,
    trace,
    research,
    geminiExtraction,
    analysis,
    opportunity,
    recommendations: recs.recommendations,
    proposal,
    emailDraft,
  };
}
