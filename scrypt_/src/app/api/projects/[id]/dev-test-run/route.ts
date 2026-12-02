import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generationQueue } from "@/lib/queue";
import { audit } from "@/lib/audit";
import { isDevelopmentTestEmail } from "@/lib/test-access";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (user.role !== "CLIENT" || !isDevelopmentTestEmail(user.email)) return Response.json({ error: "Not found." }, { status: 404 });

    const { id } = await params;
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id, deletedAt: null }, select: { id: true, status: true, paidAt: true, clientApprovedAt: true } });
    if (!project) return Response.json({ error: "Project not found." }, { status: 404 });
    const canStart = project.status === "LOCKED";
    const canRetryOutline = ["FAILED", "OUTLINE_PENDING", "GENERATING"].includes(project.status) && !project.clientApprovedAt;
    if ((!canStart && !canRetryOutline) || project.paidAt) return Response.json({ error: "Only an unpaid test project without an approved outline can use this action." }, { status: 409 });

    if (canRetryOutline) {
      const queuedJobs = await generationQueue.getJobs(["waiting", "active", "delayed"], 0, 1000);
      const alreadyQueued = queuedJobs.some(job => job.name === "outline" && job.data?.projectId === id);
      if (alreadyQueued) return Response.json({ error: "The outline job is already queued or running. Refresh the project in a moment." }, { status: 409 });
    }

    await prisma.$transaction(async tx => {
      const result = await tx.project.updateMany({ where: { id, ownerId: user.id, deletedAt: null, status: project.status, paidAt: null }, data: { status: "OUTLINE_PENDING" } });
      if (result.count !== 1) throw new Error("The project is no longer available for test generation.");
      await tx.generationJob.upsert({
        where: { idempotencyKey: `outline:${id}` },
        create: { projectId: id, idempotencyKey: `outline:${id}`, kind: "OUTLINE", stage: "OUTLINE", status: "QUEUED" },
        update: { stage: "OUTLINE", progress: 0, status: "QUEUED", error: null, completedAt: null },
      });
    });

    await audit(canRetryOutline ? "DEV_TEST_GENERATION_RETRIED" : "DEV_TEST_GENERATION_STARTED", { actorId: user.id, projectId: id, details: { paymentBypassed: true } });
    await generationQueue.add("outline", { projectId: id }, { jobId: `outline-${id}-dev-${Date.now()}`, attempts: 6, backoff: { type: "exponential", delay: 5000 }, removeOnComplete: 100 });
    return Response.json({ ok: true, message: canRetryOutline ? "Test outline retry queued. No payment was made." : "Test generation started. No payment was made." });
  } catch (error) {
    return jsonAuthError(error);
  }
}
