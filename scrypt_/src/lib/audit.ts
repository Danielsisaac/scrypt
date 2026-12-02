import { prisma } from "@/lib/prisma";

export async function audit(event: string, data: { projectId?: string; actorId?: string; details?: unknown } = {}) {
  return prisma.auditEvent.create({ data: { event, projectId: data.projectId, actorId: data.actorId, details: data.details as object | undefined } });
}
