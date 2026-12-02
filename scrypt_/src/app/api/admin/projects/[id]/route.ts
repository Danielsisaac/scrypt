import { z } from "zod";
import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { generationQueue } from "@/lib/queue";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return adminGuard(async admin => {
    const { id } = await params; const body = z.object({ action: z.enum(["hold", "release", "retry"]), note: z.string().max(2000).optional() }).safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Choose a valid admin action." }, { status: 400 });
    const project = await prisma.project.findUnique({ where: { id } }); if (!project) return Response.json({ error: "Project not found." }, { status: 404 });
    if (body.data.action === "hold") await prisma.project.update({ where: { id }, data: { status: "ON_HOLD" } });
    if (body.data.action === "release") await prisma.project.update({ where: { id }, data: { status: "REVIEW_READY" } });
    if (body.data.action === "retry") {
      const kind = project.clientApprovedAt ? "write" : "outline"; const stage = kind === "write" ? "RETRIEVAL" : "OUTLINE";
      await prisma.project.update({ where: { id }, data: { status: kind === "write" ? "OUTLINE_APPROVED" : "OUTLINE_PENDING" } });
      await prisma.generationJob.updateMany({ where: { projectId: id, idempotencyKey: `${kind}:${id}` }, data: { status: "QUEUED", error: null, stage } });
      await generationQueue.add(kind, { projectId: id }, { jobId: `${kind}-${id}-retry-${Date.now()}`, attempts: 6, backoff: { type: "exponential", delay: 5000 } });
    }
    await prisma.reviewAction.create({ data: { projectId: id, actorId: admin.id, type: body.data.action === "hold" ? "HOLD" : body.data.action === "release" ? "RELEASE" : "EDIT", note: body.data.note } });
    await audit(`ADMIN_PROJECT_${body.data.action.toUpperCase()}`, { actorId: admin.id, projectId: id, details: { note: body.data.note } });
    return Response.json({ ok: true });
  });
}
