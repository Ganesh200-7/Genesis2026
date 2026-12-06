import { Response } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { AuthRequest } from "../middleware/auth";
import { logActivity } from "../utils/activity";
import {
  searchCollegesFromSources,
  fetchAvailableStates,
  fetchStateEngineeringColleges,
  researchOfficialWebsiteAndPlacementsWithTavily,
} from "../services/discoveryService";
import { calculateOpportunityScore, opportunityWeightsSchema } from "../services/scoringService";
import {
  runPlacementAnalysisAgent,
  runTrainingRecommendationAgent,
  runProposalGenerationAgent,
  AgentStepTrace,
} from "../agents/campusAgents";

const collegeCreateSchema = z.object({
  name: z.string().min(2).max(255),
  collegeCode: z.string().optional().nullable(),
  collegeType: z.string().default("Private Engineering"),
  affiliation: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  city: z.string().default("Kurnool"),
  district: z.string().default("Kurnool"),
  state: z.string().default("Andhra Pradesh"),
  address: z.string().optional().nullable(),
  totalStudentStrength: z.number().int().min(0).optional().nullable(),
  sourceUrl: z.string().optional().nullable(),
  verificationStatus: z.string().default("Unverified"),
  isDemo: z.boolean().default(false),
  notes: z.string().optional().nullable(),
  departments: z
    .array(
      z.object({
        departmentName: z.string().min(1),
        intakeOrStrength: z.number().int().min(0).optional().nullable(),
        sourceUrl: z.string().optional().nullable(),
        verificationStatus: z.string().default("Unverified"),
      })
    )
    .default([]),
});

const placementCreateSchema = z
  .object({
    academicYear: z.string().min(4).max(20),
    departmentName: z.string().default("Overall"),
    eligibleStudents: z.number().int().min(0).optional().nullable(),
    placedStudents: z.number().int().min(0).optional().nullable(),
    averagePackageLpa: z.number().min(0).optional().nullable(),
    highestPackageLpa: z.number().min(0).optional().nullable(),
    documentedSkillGaps: z.string().optional().nullable(),
    sourceUrl: z.string().optional().nullable(),
    verificationStatus: z.string().default("Unverified"),
    isDemo: z.boolean().default(false),
  })
  .refine(
    (d) =>
      d.eligibleStudents == null ||
      d.placedStudents == null ||
      d.placedStudents <= d.eligibleStudents,
    { message: "Placed students cannot exceed eligible students." }
  );

const discoverySearchSchema = z.object({
  collegeName: z.string().optional(),
  state: z.string().default("Andhra Pradesh"),
  district: z.string().default("Kurnool"),
  city: z.string().optional(),
  collegeType: z.string().optional(),
  branch: z.string().optional(),
  maxResults: z.number().int().min(1).max(20).default(20),
});

export async function listColleges(req: AuthRequest, res: Response) {
  const { search, city, district, state, collegeType } = req.query;
  const where: Record<string, unknown> = {};
  if (city && typeof city === "string") where.city = { contains: city };
  if (district && typeof district === "string") where.district = { contains: district };
  if (state && typeof state === "string") where.state = { contains: state };
  if (collegeType && typeof collegeType === "string") where.collegeType = { contains: collegeType };
  if (search && typeof search === "string") {
    where.OR = [
      { name: { contains: search } },
      { city: { contains: search } },
      { collegeCode: { contains: search } },
    ];
  }

  const colleges = await prisma.college.findMany({
    where,
    include: {
      departments: true,
      contacts: true,
      placementMetrics: true,
      recruiters: true,
      dataSources: true,
    },
    orderBy: { id: "asc" },
  });
  res.json(colleges);
}

export async function getCollege(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const college = await prisma.college.findUnique({
    where: { id },
    include: {
      departments: true,
      contacts: true,
      placementMetrics: { orderBy: { academicYear: "desc" } },
      recruiters: true,
      dataSources: true,
    },
  });
  if (!college) {
    res.status(404).json({ detail: "College not found" });
    return;
  }
  res.json(college);
}

export async function createCollege(req: AuthRequest, res: Response) {
  const parsed = collegeCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: parsed.error.issues[0]?.message ?? "Invalid college data" });
    return;
  }

  const existing = await prisma.college.findFirst({
    where: {
      name: parsed.data.name,
      city: parsed.data.city,
    },
  });
  if (existing) {
    res.status(409).json({
      detail: `Duplicate prevented: "${parsed.data.name}" in ${parsed.data.city} already exists.`,
    });
    return;
  }

  const now = new Date();
  const { departments, ...collegeData } = parsed.data;

  const college = await prisma.college.create({
    data: {
      ...collegeData,
      retrievedAt: now,
      lastVerifiedDate: collegeData.verificationStatus === "Verified" ? now : null,
      departments: {
        create: departments.map((d) => ({
          departmentName: d.departmentName,
          intakeOrStrength: d.intakeOrStrength ?? null,
          sourceUrl: d.sourceUrl ?? collegeData.sourceUrl ?? null,
          retrievedAt: now,
          verificationStatus: d.verificationStatus,
        })),
      },
      crmRecords: {
        create: {
          stage: "New Prospect",
          assignedOwner: req.user?.fullName ?? "Partnership Team",
          interactionHistory: JSON.stringify([]),
        },
      },
    },
    include: {
      departments: true,
      placementMetrics: true,
      recruiters: true,
      dataSources: true,
    },
  });

  if (collegeData.sourceUrl) {
    await prisma.dataSource.create({
      data: {
        collegeId: college.id,
        fieldName: "College Profile",
        fieldValue: college.website ?? college.name,
        sourceName: "Manual / Official Entry",
        sourceUrl: collegeData.sourceUrl,
        retrievedAt: now,
        verificationStatus: collegeData.verificationStatus,
      },
    });
  }

  await logActivity({
    action: "COLLEGE_CREATED",
    entityType: "college",
    entityId: college.id,
    userEmail: req.user?.email,
    summary: `Added college "${college.name}" (${college.city}, ${college.state}).`,
    newState: { name: college.name, verificationStatus: college.verificationStatus },
  });

  res.status(201).json(college);
}

export async function updateCollege(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.college.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ detail: "College not found" });
    return;
  }

  const data: Record<string, unknown> = {};
  const allowed = [
    "name",
    "collegeCode",
    "collegeType",
    "affiliation",
    "website",
    "city",
    "district",
    "state",
    "address",
    "totalStudentStrength",
    "sourceUrl",
    "verificationStatus",
    "notes",
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) data[key] = req.body[key];
  }
  if (data.verificationStatus === "Verified") {
    data.lastVerifiedDate = new Date();
  }

  const updated = await prisma.college.update({
    where: { id },
    data,
    include: {
      departments: true,
      placementMetrics: true,
      recruiters: true,
      dataSources: true,
    },
  });

  await logActivity({
    action: "COLLEGE_UPDATED",
    entityType: "college",
    entityId: id,
    userEmail: req.user?.email,
    summary: `Updated profile for "${updated.name}".`,
    previousState: { verificationStatus: existing.verificationStatus },
    newState: { verificationStatus: updated.verificationStatus },
  });

  res.json(updated);
}

export async function deleteCollege(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.college.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ detail: "College not found" });
    return;
  }
  await prisma.college.delete({ where: { id } });
  await logActivity({
    action: "COLLEGE_DELETED",
    entityType: "college",
    entityId: id,
    userEmail: req.user?.email,
    summary: `Deleted college "${existing.name}".`,
  });
  res.json({ deleted: true, id });
}

export async function getDiscoveryStates(_req: AuthRequest, res: Response) {
  try {
    const states = await fetchAvailableStates();
    res.json({ states });
  } catch (err) {
    res.status(502).json({ detail: (err as Error).message });
  }
}

export async function getAPCollegesDirectory(req: AuthRequest, res: Response) {
  try {
    const state = typeof req.query.state === "string" && req.query.state.trim()
      ? req.query.state.trim()
      : "Andhra Pradesh";
    const colleges = await fetchStateEngineeringColleges(state);
    res.json({ state, total: colleges.length, colleges });
  } catch (err) {
    res.status(502).json({ detail: (err as Error).message });
  }
}

export async function researchCollegeExternal(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const college = await prisma.college.findUnique({ where: { id } });
  if (!college) {
    res.status(404).json({ detail: "College not found" });
    return;
  }

  const research = await researchOfficialWebsiteAndPlacementsWithTavily(
    college.name,
    college.district,
    college.state
  );

  if (research.officialWebsite && !college.website) {
    await prisma.college.update({
      where: { id },
      data: {
        website: research.officialWebsite,
        verificationStatus: "Verified",
        lastVerifiedDate: new Date(),
      },
    });
  }

  await logActivity({
    action: "EXTERNAL_RESEARCH_COMPLETED",
    entityType: "college",
    entityId: id,
    userEmail: req.user?.email,
    summary: `Researched official website and placement reports for ${college.name}.`,
  });

  res.json(research);
}

export async function discoverColleges(req: AuthRequest, res: Response) {
  const parsed = discoverySearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: parsed.error.issues[0]?.message ?? "Invalid search parameters" });
    return;
  }

  let searchResult;
  try {
    searchResult = await searchCollegesFromSources(parsed.data);
  } catch (err) {
    res.status(502).json({
      detail: `College API error: ${(err as Error).message}. You can still add colleges manually.`,
    });
    return;
  }

  const trace: AgentStepTrace[] = [
    {
      step: "Indian Colleges API Retrieval",
      status: "completed",
      detail: searchResult.message,
      sourcesUsed: searchResult.results.map((r) => r.sourceUrl),
      requiresHumanApproval: false,
    },
  ];

  let newlyAdded = 0;
  let duplicatesSkipped = 0;
  const savedColleges = [];

  for (const item of searchResult.results) {
    if (!item.sourceUrl) continue;

    const duplicate = await prisma.college.findFirst({
      where: {
        OR: [
          { collegeCode: item.aicteId },
          { name: item.name, district: item.district },
        ],
      },
      include: { departments: true, placementMetrics: true, recruiters: true, dataSources: true },
    });

    if (duplicate) {
      duplicatesSkipped += 1;
      savedColleges.push(duplicate);
      continue;
    }

    const created = await prisma.college.create({
      data: {
        name: item.name,
        collegeCode: item.aicteId,
        collegeType: item.collegeType,
        affiliation: item.affiliation ?? null,
        website: item.website ?? null,
        city: item.city,
        district: item.district,
        state: item.state,
        address: item.address ?? null,
        totalStudentStrength: item.totalIntake ?? null,
        sourceUrl: item.sourceUrl,
        retrievedAt: item.retrievedAt,
        lastVerifiedDate: item.website ? item.retrievedAt : null,
        verificationStatus: item.verificationStatus,
        departments: {
          create: item.programmes.map((p) => ({
            departmentName: p.course,
            intakeOrStrength: p.intake,
            sourceUrl: item.sourceUrl,
            retrievedAt: item.retrievedAt,
            verificationStatus: "Verified",
          })),
        },
        dataSources: {
          create: {
            fieldName: "AICTE Institution Record",
            fieldValue: `AICTE ID: ${item.aicteId} | ${item.district}, ${item.state}`,
            sourceName: "Indian Colleges API",
            sourceUrl: item.sourceUrl,
            retrievedAt: item.retrievedAt,
            verificationStatus: item.verificationStatus,
          },
        },
        crmRecords: {
          create: {
            stage: "Research Completed",
            assignedOwner: req.user?.fullName ?? "Partnership Team",
            interactionHistory: JSON.stringify([]),
          },
        },
      },
      include: { departments: true, placementMetrics: true, recruiters: true, dataSources: true },
    });

    newlyAdded += 1;
    savedColleges.push(created);
  }

  trace.push({
    step: "Deduplication & Database Storage",
    status: "completed",
    detail: `Added ${newlyAdded} new college(s), skipped ${duplicatesSkipped} duplicate(s).`,
    sourcesUsed: [],
    requiresHumanApproval: false,
  });

  await logActivity({
    action: "EXTERNAL_DATA_RETRIEVED",
    entityType: "discovery",
    userEmail: req.user?.email,
    summary: `Discovery search (${parsed.data.district}, ${parsed.data.state}): ${savedColleges.length} found, ${newlyAdded} newly added.`,
  });

  res.json({
    colleges: savedColleges,
    total_found: savedColleges.length,
    newly_added: newlyAdded,
    duplicates_skipped: duplicatesSkipped,
    source_mode: searchResult.mode,
    message: searchResult.message,
    agent_trace: trace,
  });
}

export async function getPlacements(req: AuthRequest, res: Response) {
  const collegeId = Number(req.params.id);
  const metrics = await prisma.placementMetric.findMany({
    where: { collegeId },
    orderBy: [{ academicYear: "desc" }, { departmentName: "asc" }],
  });
  res.json(metrics);
}

export async function addPlacementMetric(req: AuthRequest, res: Response) {
  const collegeId = Number(req.params.id);
  const college = await prisma.college.findUnique({ where: { id: collegeId } });
  if (!college) {
    res.status(404).json({ detail: "College not found" });
    return;
  }

  const parsed = placementCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: parsed.error.issues[0]?.message ?? "Invalid placement data" });
    return;
  }

  const d = parsed.data;
  const pct =
    d.eligibleStudents && d.eligibleStudents > 0 && d.placedStudents != null
      ? Number(((d.placedStudents / d.eligibleStudents) * 100).toFixed(2))
      : null;

  const metric = await prisma.placementMetric.create({
    data: {
      collegeId,
      academicYear: d.academicYear,
      departmentName: d.departmentName,
      eligibleStudents: d.eligibleStudents ?? null,
      placedStudents: d.placedStudents ?? null,
      placementPercentage: pct,
      averagePackageLpa: d.averagePackageLpa ?? null,
      highestPackageLpa: d.highestPackageLpa ?? null,
      documentedSkillGaps: d.documentedSkillGaps ?? null,
      sourceUrl: d.sourceUrl ?? null,
      retrievedAt: new Date(),
      verificationStatus: d.verificationStatus,
      isDemo: d.isDemo || college.isDemo,
    },
  });

  await logActivity({
    action: "PLACEMENT_METRIC_ADDED",
    entityType: "placement_metric",
    entityId: metric.id,
    userEmail: req.user?.email,
    summary: `Recorded ${metric.academicYear} (${metric.departmentName}) placement metric for ${college.name}.`,
  });

  res.status(201).json(metric);
}

export async function analyzePlacements(req: AuthRequest, res: Response) {
  const collegeId = Number(req.params.id);
  try {
    const result = await runPlacementAnalysisAgent(collegeId);
    await logActivity({
      action: "PLACEMENT_ANALYZED",
      entityType: "college",
      entityId: collegeId,
      userEmail: req.user?.email,
      summary: `Ran placement analysis for ${result.collegeName} (${result.mode}).`,
    });
    res.json(result);
  } catch (err) {
    res.status(404).json({ detail: (err as Error).message });
  }
}

export async function scoreOpportunity(req: AuthRequest, res: Response) {
  const collegeId = Number(req.params.id);
  const parsed = opportunityWeightsSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ detail: parsed.error.issues[0]?.message ?? "Invalid weights" });
    return;
  }

  try {
    const opp = await calculateOpportunityScore(collegeId, parsed.data);
    await logActivity({
      action: "OPPORTUNITY_SCORED",
      entityType: "opportunity",
      entityId: opp.id,
      userEmail: req.user?.email,
      summary: `Calculated opportunity score ${opp.overallScore ?? "Insufficient Data"} (${opp.category}) for ${opp.college.name}.`,
    });
    res.json(opp);
  } catch (err) {
    res.status(404).json({ detail: (err as Error).message });
  }
}

export async function generateRecommendations(req: AuthRequest, res: Response) {
  const collegeId = Number(req.params.id);
  try {
    const result = await runTrainingRecommendationAgent(collegeId);
    await logActivity({
      action: "RECOMMENDATION_GENERATED",
      entityType: "college",
      entityId: collegeId,
      userEmail: req.user?.email,
      summary: `Generated ${result.recommendations.length} training recommendation(s) (${result.mode}).`,
    });
    res.json(result);
  } catch (err) {
    res.status(404).json({ detail: (err as Error).message });
  }
}

export async function getRecommendations(req: AuthRequest, res: Response) {
  const collegeId = Number(req.params.id);
  const recs = await prisma.trainingRecommendation.findMany({
    where: { collegeId },
    orderBy: { createdAt: "desc" },
  });
  res.json(recs);
}

const contactSchema = z.object({
  contactType: z.enum(["Placement Officer", "Principal", "General Office"]),
  contactName: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  alternateEmail: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  alternatePhone: z.string().optional().nullable(),
  officePhone: z.string().optional().nullable(),
  sourceUrl: z.string().optional().nullable(),
  verificationStatus: z.string().default("Verified"),
});

export async function upsertCollegeContact(req: AuthRequest, res: Response) {
  if (req.user?.role !== "admin") {
    res.status(403).json({ detail: "Admin access required to edit college contacts." });
    return;
  }

  const collegeId = Number(req.params.id);
  const contactId = req.params.contactId ? Number(req.params.contactId) : null;
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: parsed.error.issues[0]?.message ?? "Invalid contact data" });
    return;
  }

  const data = {
    ...parsed.data,
    retrievedAt: new Date(),
  };

  const contact = contactId
    ? await prisma.collegeContact.update({ where: { id: contactId }, data })
    : await prisma.collegeContact.create({ data: { collegeId, ...data } });

  await logActivity({
    action: contactId ? "CONTACT_UPDATED" : "CONTACT_ADDED",
    entityType: "college_contact",
    entityId: contact.id,
    userEmail: req.user.email,
    summary: `${contactId ? "Updated" : "Added"} ${contact.contactType} contact for college #${collegeId}.`,
  });

  res.json(contact);
}

export async function deleteCollegeContact(req: AuthRequest, res: Response) {
  if (req.user?.role !== "admin") {
    res.status(403).json({ detail: "Admin access required to delete college contacts." });
    return;
  }
  const contactId = Number(req.params.contactId);
  await prisma.collegeContact.delete({ where: { id: contactId } });
  res.json({ deleted: true, id: contactId });
}

export async function generateProposal(req: AuthRequest, res: Response) {
  const collegeId = Number(req.params.id);
  try {
    const proposal = await runProposalGenerationAgent(collegeId);
    await logActivity({
      action: "PROPOSAL_GENERATED",
      entityType: "proposal",
      entityId: proposal.id,
      userEmail: req.user?.email,
      summary: `Generated proposal v${proposal.version} for ${proposal.college.name}.`,
    });
    res.status(201).json(proposal);
  } catch (err) {
    res.status(404).json({ detail: (err as Error).message });
  }
}
