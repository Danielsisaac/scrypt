import { z } from "zod";
import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { generationQueue } from "@/lib/queue";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return adminGuard(async admin => {
    const { id } = await params; const body = z.object({ sentence: z.string().trim().min(1).max(4000), trainStyle: z.boolean().default(false) }).safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Enter the accepted sentence." }, { status: 400 });
    const claim = await prisma.claim.findUnique({ where: { id } }); if (!claim) return Response.json({ error: "Claim not found." }, { status: 404 });
    await prisma.claim.update({ where: { id }, data: { sentence: body.data.sentence, supportStatus: "ADMIN_ACCEPTED" } });
    if (body.data.trainStyle && body.data.sentence !== claim.sentence) {
      const feedback = await prisma.styleFeedback.create({ data: { adminId: admin.id, projectId: claim.projectId, original: claim.sentence, accepted: body.data.sentence } });
      await generationQueue.add("style-learn", { projectId: claim.projectId, feedbackId: feedback.id }, { jobId: `style-${feedback.id}`, attempts: 4, backoff: { type: "exponential", delay: 5000 } });
    }
    await prisma.project.update({ where: { id: claim.projectId }, data: { status: "REVIEW_READY" } });
    await generationQueue.add("export", { projectId: claim.projectId }, { jobId: `export-${claim.projectId}-${Date.now()}`, attempts: 4, backoff: { type: "exponential", delay: 5000 } });
    await prisma.reviewAction.create({ data: { projectId: claim.projectId, actorId: admin.id, type: "EDIT", content: { claimId: id, trainStyle: body.data.trainStyle } } });
    await audit("ADMIN_EDITED_CLAIM", { actorId: admin.id, projectId: claim.projectId, details: { claimId: id, trainStyle: body.data.trainStyle } });
    return Response.json({ ok: true });
  });
}
