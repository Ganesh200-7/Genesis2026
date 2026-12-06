import { Response } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { AuthRequest } from "../middleware/auth";
import { logActivity } from "../utils/activity";
import {
  runOutreachDraftingAgent,
  runCentralAgentAssistant,
  runFullAgentPipeline,
} from "../agents/campusAgents";
import { llmStatus } from "../services/llmService";
import { tavilyQuotaStatus } from "../services/discoveryService";

const outreachGenerateSchema = z.object({
  collegeId: z.number().int(),
  proposalId: z.number().int().optional().nullable(),
  channel: z.enum(["email", "whatsapp"]),
});

const crmCreateSchema = z.object({
  collegeId: z.number().int(),
  stage: z.string().default("New Prospect"),
  assignedOwner: z.string().default("Partnership Team"),
  nextFollowUpDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  outcome: z.string().optional().nullable(),
});

const followUpCreateSchema = z.object({
  collegeId: z.number().int(),
  title: z.string().min(2).max(255),
  dueDate: z.string(),
  assignedTo: z.string().default("Partnership Team"),
  notes: z.string().optional().nullable(),
});

export async function listOpportunities(_req: AuthRequest, res: Response) {
  const opps = await prisma.opportunity.findMany({
    include: {
      factors: true,
      college: { select: { name: true, city: true, isDemo: true } },
    },
    orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
  });
  res.json(opps);
}

export async function listTrainingPrograms(_req: AuthRequest, res: Response) {
  const programs = await prisma.trainingProgram.findMany({ orderBy: { id: "asc" } });
  res.json(programs);
}

export async function updateRecommendation(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.trainingRecommendation.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ detail: "Recommendation not found" });
    return;
  }

  const allowed = [
    "programName",
    "targetDepartment",
    "targetStudentGroup",
    "suggestedDuration",
    "deliveryMode",
    "identifiedNeed",
    "reason",
    "expectedOutcomes",
  ];
  const data: Record<string, unknown> = { isEdited: true };
  for (const k of allowed) {
    if (req.body[k] !== undefined) data[k] = req.body[k];
  }

  const updated = await prisma.trainingRecommendation.update({ where: { id }, data });
  res.json(updated);
}

export async function listProposals(req: AuthRequest, res: Response) {
  const collegeId = req.query.collegeId ? Number(req.query.collegeId) : undefined;
  const proposals = await prisma.proposal.findMany({
    where: collegeId ? { collegeId } : undefined,
    include: { college: { select: { name: true, isDemo: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.json(proposals);
}

export async function updateProposal(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.proposal.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ detail: "Proposal not found" });
    return;
  }

  const allowed = [
    "title",
    "collegeIntroduction",
    "placementOverview",
    "trainingRequirements",
    "recommendedPrograms",
    "trainingObjectives",
    "courseDuration",
    "deliveryMethod",
    "expectedOutcomes",
    "proposedSchedule",
    "commercialAssumptions",
    "nextSteps",
    "status",
  ];
  const data: Record<string, unknown> = {};
  for (const k of allowed) {
    if (req.body[k] !== undefined) data[k] = req.body[k];
  }

  const updated = await prisma.proposal.update({
    where: { id },
    data,
    include: { college: { select: { name: true, isDemo: true } } },
  });

  await logActivity({
    action: "PROPOSAL_EDITED",
    entityType: "proposal",
    entityId: id,
    userEmail: req.user?.email,
    summary: `Edited proposal "${updated.title}" (status: ${updated.status}).`,
  });

  res.json(updated);
}

export async function generateOutreach(req: AuthRequest, res: Response) {
  const parsed = outreachGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: parsed.error.issues[0]?.message ?? "Invalid outreach request" });
    return;
  }
  try {
    const msg = await runOutreachDraftingAgent(parsed.data);
    await logActivity({
      action: "OUTREACH_GENERATED",
      entityType: "outreach_message",
      entityId: msg.id,
      userEmail: req.user?.email,
      summary: `Generated ${msg.channel} draft for ${msg.college.name} (Pending Approval).`,
    });
    res.status(201).json(msg);
  } catch (err) {
    res.status(404).json({ detail: (err as Error).message });
  }
}

export async function listOutreach(req: AuthRequest, res: Response) {
  const collegeId = req.query.collegeId ? Number(req.query.collegeId) : undefined;
  const messages = await prisma.outreachMessage.findMany({
    where: collegeId ? { collegeId } : undefined,
    include: { college: { select: { name: true, isDemo: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.json(messages);
}

export async function updateOutreach(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.outreachMessage.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ detail: "Outreach draft not found" });
    return;
  }
  const updated = await prisma.outreachMessage.update({
    where: { id },
    data: {
      subject: req.body.subject !== undefined ? req.body.subject : existing.subject,
      body: req.body.body !== undefined ? req.body.body : existing.body,
    },
    include: { college: { select: { name: true, isDemo: true } } },
  });
  res.json(updated);
}

export async function approveOutreach(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.outreachMessage.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ detail: "Outreach draft not found" });
    return;
  }

  const now = new Date();
  const updated = await prisma.outreachMessage.update({
    where: { id },
    data: {
      approvalStatus: "Approved",
      approvedBy: req.user?.email ?? "reviewer",
      approvedAt: now,
      rejectionReason: null,
    },
    include: { college: { select: { name: true, isDemo: true } } },
  });

  await prisma.approval.create({
    data: {
      entityType: "outreach_message",
      entityId: id,
      status: "Approved",
      reviewerEmail: req.user?.email,
      reviewedAt: now,
      comments: req.body?.comments ?? "Approved by human reviewer",
    },
  });

  await logActivity({
    action: "OUTREACH_APPROVED",
    entityType: "outreach_message",
    entityId: id,
    userEmail: req.user?.email,
    summary: `Approved ${updated.channel} outreach draft for ${updated.college.name}. (External send remains disabled until integration is configured).`,
    previousState: { approvalStatus: existing.approvalStatus },
    newState: { approvalStatus: "Approved" },
  });

  res.json(updated);
}

export async function rejectOutreach(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.outreachMessage.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ detail: "Outreach draft not found" });
    return;
  }

  const now = new Date();
  const reason = req.body?.comments ?? "Rejected by reviewer";
  const updated = await prisma.outreachMessage.update({
    where: { id },
    data: {
      approvalStatus: "Rejected",
      approvedBy: req.user?.email ?? "reviewer",
      approvedAt: now,
      rejectionReason: reason,
    },
    include: { college: { select: { name: true, isDemo: true } } },
  });

  await prisma.approval.create({
    data: {
      entityType: "outreach_message",
      entityId: id,
      status: "Rejected",
      reviewerEmail: req.user?.email,
      reviewedAt: now,
      comments: reason,
    },
  });

  await logActivity({
    action: "OUTREACH_REJECTED",
    entityType: "outreach_message",
    entityId: id,
    userEmail: req.user?.email,
    summary: `Rejected ${updated.channel} outreach draft for ${updated.college.name}: ${reason}`,
    previousState: { approvalStatus: existing.approvalStatus },
    newState: { approvalStatus: "Rejected" },
  });

  res.json(updated);
}

export async function sendApprovedOutreach(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.outreachMessage.findUnique({
    where: { id },
    include: { college: { include: { contacts: true } } },
  });
  if (!existing) {
    res.status(404).json({ detail: "Outreach draft not found" });
    return;
  }
  if (existing.approvalStatus !== "Approved") {
    res.status(403).json({
      detail: "Human approval is required before sending any outreach message.",
    });
    return;
  }

  const recipientEmail =
    req.body?.recipientEmail ||
    existing.college.contacts.find((c) => c.email)?.email ||
    "Not Available";

  const rawPhone =
    existing.college.contacts.find((c) => c.phone)?.phone ||
    existing.college.contacts.find((c) => c.alternatePhone)?.alternatePhone ||
    "";
  const digitsOnly = rawPhone.replace(/\D/g, "");
  const recipientPhone =
    digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;

  await logActivity({
    action: "OUTREACH_DISPATCHED",
    entityType: "outreach_message",
    entityId: id,
    userEmail: req.user?.email,
    summary: `Authorized user dispatched approved ${existing.channel} to ${existing.college.name} (${
      existing.channel === "whatsapp" ? recipientPhone || "WhatsApp" : recipientEmail
    }).`,
  });

  res.json({
    dispatched: true,
    id,
    recipientEmail,
    recipientPhone,
    subject: existing.subject,
    channel: existing.channel,
  });
}

export async function listCRM(req: AuthRequest, res: Response) {
  const stage = typeof req.query.stage === "string" ? req.query.stage : undefined;
  const records = await prisma.cRMRecord.findMany({
    where: stage ? { stage } : undefined,
    include: {
      college: { select: { name: true, city: true, isDemo: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  res.json(records);
}

export async function createCRM(req: AuthRequest, res: Response) {
  const parsed = crmCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: parsed.error.issues[0]?.message ?? "Invalid CRM payload" });
    return;
  }
  const d = parsed.data;
  const record = await prisma.cRMRecord.create({
    data: {
      collegeId: d.collegeId,
      stage: d.stage,
      assignedOwner: d.assignedOwner,
      nextFollowUpDate: d.nextFollowUpDate ? new Date(d.nextFollowUpDate) : null,
      notes: d.notes ?? null,
      outcome: d.outcome ?? null,
      interactionHistory: JSON.stringify([]),
    },
    include: { college: { select: { name: true, city: true, isDemo: true } } },
  });

  await logActivity({
    action: "CRM_CREATED",
    entityType: "crm_record",
    entityId: record.id,
    userEmail: req.user?.email,
    summary: `Created CRM pipeline entry for ${record.college.name} at stage "${record.stage}".`,
  });

  res.status(201).json(record);
}

export async function updateCRM(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.cRMRecord.findUnique({
    where: { id },
    include: { college: { select: { name: true } } },
  });
  if (!existing) {
    res.status(404).json({ detail: "CRM record not found" });
    return;
  }

  let history: Array<{ date: string; note: string; user?: string }> = [];
  try {
    history = JSON.parse(existing.interactionHistory || "[]");
  } catch {
    history = [];
  }

  if (req.body.newInteraction) {
    history.unshift({
      date: new Date().toISOString(),
      note: String(req.body.newInteraction),
      user: req.user?.email,
    });
  }

  const updated = await prisma.cRMRecord.update({
    where: { id },
    data: {
      stage: req.body.stage ?? existing.stage,
      assignedOwner: req.body.assignedOwner ?? existing.assignedOwner,
      lastInteractionDate: req.body.newInteraction
        ? new Date()
        : req.body.lastInteractionDate
        ? new Date(req.body.lastInteractionDate)
        : existing.lastInteractionDate,
      nextFollowUpDate:
        req.body.nextFollowUpDate !== undefined
          ? req.body.nextFollowUpDate
            ? new Date(req.body.nextFollowUpDate)
            : null
          : existing.nextFollowUpDate,
      notes: req.body.notes !== undefined ? req.body.notes : existing.notes,
      outcome: req.body.outcome !== undefined ? req.body.outcome : existing.outcome,
      interactionHistory: JSON.stringify(history),
    },
    include: { college: { select: { name: true, city: true, isDemo: true } } },
  });

  if (req.body.stage && req.body.stage !== existing.stage) {
    await logActivity({
      action: "CRM_STAGE_CHANGED",
      entityType: "crm_record",
      entityId: id,
      userEmail: req.user?.email,
      summary: `Moved ${existing.college.name} from "${existing.stage}" to "${updated.stage}".`,
      previousState: { stage: existing.stage },
      newState: { stage: updated.stage },
    });
  }

  res.json(updated);
}

export async function listFollowUps(_req: AuthRequest, res: Response) {
  const tasks = await prisma.followUpTask.findMany({
    include: { college: { select: { name: true, city: true } } },
    orderBy: { dueDate: "asc" },
  });
  res.json(tasks);
}

export async function createFollowUp(req: AuthRequest, res: Response) {
  const parsed = followUpCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: parsed.error.issues[0]?.message ?? "Invalid follow-up data" });
    return;
  }
  const d = parsed.data;
  const task = await prisma.followUpTask.create({
    data: {
      collegeId: d.collegeId,
      title: d.title,
      dueDate: new Date(d.dueDate),
      assignedTo: d.assignedTo,
      notes: d.notes ?? null,
    },
    include: { college: { select: { name: true, city: true } } },
  });

  await logActivity({
    action: "FOLLOWUP_CREATED",
    entityType: "follow_up_task",
    entityId: task.id,
    userEmail: req.user?.email,
    summary: `Scheduled follow-up "${task.title}" for ${task.college.name}.`,
  });

  res.status(201).json(task);
}

export async function updateFollowUp(req: AuthRequest, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.followUpTask.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ detail: "Follow-up task not found" });
    return;
  }
  const updated = await prisma.followUpTask.update({
    where: { id },
    data: {
      status: req.body.status ?? existing.status,
      notes: req.body.notes !== undefined ? req.body.notes : existing.notes,
    },
    include: { college: { select: { name: true, city: true } } },
  });
  res.json(updated);
}

export async function listActivity(req: AuthRequest, res: Response) {
  const limit = Math.min(200, Number(req.query.limit || 100));
  const logs = await prisma.activityLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  res.json(logs);
}

export async function getSettingsStatus(_req: AuthRequest, res: Response) {
  res.json({
    ai_provider: env.AI_PROVIDER,
    ai_model: env.AI_MODEL,
    ai_configured: env.aiConfigured,
    ai_quota: llmStatus,
    search_provider: env.SEARCH_PROVIDER,
    search_configured: Boolean(env.SEARCH_API_KEY),
    tavily_quota: tavilyQuotaStatus,
    external_send_enabled: false,
    default_location: "All India (Initial Focus: Kurnool, AP)",
    database_provider: env.DATABASE_URL.startsWith("postgresql") ? "PostgreSQL" : "SQLite (Local Dev)",
  });
}

export async function askAgentAssistant(req: AuthRequest, res: Response) {
  const collegeId = Number(req.body?.collegeId);
  const question = String(req.body?.question || "").trim();
  if (!collegeId || !question) {
    res.status(400).json({ detail: "collegeId and question are required." });
    return;
  }
  try {
    const result = await runCentralAgentAssistant({ collegeId, question });
    await logActivity({
      action: "AI_ASSISTANT_QUERY",
      entityType: "college",
      entityId: collegeId,
      userEmail: req.user?.email,
      summary: `AI Assistant answered query for ${result.collegeName} (${result.mode}).`,
    });
    res.json(result);
  } catch (err) {
    res.status(404).json({ detail: (err as Error).message });
  }
}

export async function runAgentPipeline(req: AuthRequest, res: Response) {
  const collegeId = Number(req.body?.collegeId);
  if (!collegeId) {
    res.status(400).json({ detail: "collegeId is required." });
    return;
  }
  try {
    const result = await runFullAgentPipeline(collegeId);
    await logActivity({
      action: "AI_PIPELINE_EXECUTED",
      entityType: "college",
      entityId: collegeId,
      userEmail: req.user?.email,
      summary: `Executed full AI agent pipeline for ${result.collegeName}.`,
    });
    res.json(result);
  } catch (err) {
    res.status(404).json({ detail: (err as Error).message });
  }
}
