import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { generationQueue } from "@/lib/queue";
import { defaultWordCaps } from "@/lib/packages";
import { z } from "zod";

const schema = z.object({ content: z.unknown().optional(), approve: z.boolean().optional() });
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(); const { id } = await params; const input = schema.safeParse(await request.json().catch(() => null));
    if (!input.success) return Response.json({ error: "Invalid outline update." }, { status: 400 });
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id, deletedAt: null }, include: { package: true, sections: true, outlines: { orderBy: { version: "desc" }, take: 1 } } });
    if (!project) return Response.json({ error: "Project not found." }, { status: 404 });
    const outline = project.outlines[0];
    if (!outline || project.status !== "OUTLINE_REVIEW") return Response.json({ error: "No outline is ready for review." }, { status: 409 });
    if (input.data.content !== undefined) {
      const content = input.data.content as { sections?: unknown };
      if (!Array.isArray(content?.sections)) return Response.json({ error: "Outline content must contain sections." }, { status: 400 });
      const proposed = content.sections as Array<{ key?: unknown; title?: unknown; chapter?: unknown; targetWords?: unknown }>;
      const existingKeys = new Set(project.sections.map(s => s.key));
      if (proposed.length !== existingKeys.size || proposed.some(s => typeof s.key !== "string" || !existingKeys.has(s.key) || typeof s.title !== "string" || !s.title.trim() || typeof s.chapter !== "number" || !Number.isInteger(s.targetWords) || (s.targetWords as number) < 100)) return Response.json({ error: "Keep the generated sections and provide a title and target of at least 100 words for each." }, { status: 400 });
      const chapterSet = new Set(project.scope === "CHAPTERS_1_2" ? [1, 2] : project.scope === "SELECTED_CHAPTERS" ? project.selectedChapters : [1, 2, 3, 4, 5]);
      if (proposed.some(s => !chapterSet.has(s.chapter as number))) return Response.json({ error: "A section is outside this project’s selected chapter scope." }, { status: 400 });
      const degreeCap = defaultWordCaps[project.degree];
      const packageCap = project.package?.maxWords ?? degreeCap;
      const maxWords = project.scope === "CHAPTERS_1_2" ? Math.min(packageCap, degreeCap) : packageCap;
      if (proposed.reduce((sum, s) => sum + (s.targetWords as number), 0) > maxWords) return Response.json({ error: `Section targets cannot exceed the ${maxWords.toLocaleString()} word package cap.` }, { status: 400 });
      await prisma.$transaction(async tx => {
        await tx.outline.update({ where: { id: outline.id }, data: { content: input.data.content as object } });
        for (const section of proposed) await tx.manuscriptSection.update({ where: { projectId_key: { projectId: id, key: section.key as string } }, data: { title: section.title as string, chapter: section.chapter as number, targetWords: section.targetWords as number } });
      });
    }
    if (input.data.approve) {
      await prisma.$transaction([prisma.outline.update({ where: { id: outline.id }, data: { status: "APPROVED", approvedAt: new Date() } }), prisma.project.update({ where: { id }, data: { status: "OUTLINE_APPROVED", clientApprovedAt: new Date() } }), prisma.generationJob.upsert({ where: { idempotencyKey: `write:${id}` }, create: { projectId: id, idempotencyKey: `write:${id}`, kind: "WRITE", stage: "RETRIEVAL", status: "QUEUED" }, update: {} })]);
      await generationQueue.add("write", { projectId: id }, { jobId: `write-${id}`, attempts: 6, backoff: { type: "exponential", delay: 5000 }, removeOnComplete: 100 });
      await audit("CLIENT_APPROVED_OUTLINE", { actorId: user.id, projectId: id });
    }
    const latest = await prisma.outline.findUnique({ where: { id: outline.id } });
    return Response.json({ outline: latest, approved: Boolean(input.data.approve) });
  } catch (e) { return jsonAuthError(e); }
}
