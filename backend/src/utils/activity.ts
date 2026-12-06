import { prisma } from "../config/prisma";

export async function logActivity(params: {
  action: string;
  entityType: string;
  summary: string;
  entityId?: string | number | null;
  userEmail?: string | null;
  previousState?: unknown;
  newState?: unknown;
}) {
  return prisma.activityLog.create({
    data: {
      userEmail: params.userEmail ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
      summary: params.summary,
      previousState: params.previousState !== undefined ? JSON.stringify(params.previousState) : null,
      newState: params.newState !== undefined ? JSON.stringify(params.newState) : null,
    },
  });
}
