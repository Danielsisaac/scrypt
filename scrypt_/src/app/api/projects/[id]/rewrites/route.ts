import { z } from "zod";
import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rewriteText } from "@/lib/rewriter";
import { applySectionCandidate } from "@/lib/rewrites";
import { createExports } from "@/lib/exports";

const rewriteSchema = z.object({ sectionKey: z.string().min(1).max(100), tone: z.string().min(1).max(60), intensity: z.number().int().min(0).max(100) });
const selectSchema = z.object({ sectionKey: z.string().min(1).max(100), selectedCandidate: z.number().int().min(0) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const body = rewriteSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Invalid rewrite request." }, { status: 400 });
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id, deletedAt: null }, select: { id: true } });
    if (!project) return Response.json({ error: "Project not found." }, { status: 404 });
    const section = await prisma.manuscriptSection.findUnique({ where: { projectId_key: { projectId: id, key: body.data.sectionKey } } });
    if (!section) return Response.json({ error: "Section text is not available for rewriting." }, { status: 404 });
    const sourceClaims = section.originalContent ? [] : await prisma.claim.findMany({ where: { projectId: id, sectionKey: section.key, supportStatus: { not: "DROPPED_UNSUPPORTED" } }, orderBy: { sentenceIndex: "asc" }, select: { sentence: true } });
    const originalContent = section.originalContent ?? sourceClaims.map(claim => claim.sentence).join("\n\n");
    if (!originalContent.trim()) return Response.json({ error: "Section text is not available for rewriting." }, { status: 404 });
    let candidates;
    let rewriteError: string | null = null;
    try { candidates = await rewriteText(originalContent, body.data.tone, body.data.intensity); }
    catch (error) {
      rewriteError = error instanceof Error ? error.message : "The rewrite service is unavailable.";
      candidates = [{ text: originalContent, tone: body.data.tone, intensity: body.data.intensity, changeRatio: 0, score: 0, flaggedSentences: [], warnings: ["Original text retained because rewriting failed."] }];
    }
    const saved = await applySectionCandidate(id, section.key, 0, candidates, originalContent, body.data.tone, body.data.intensity, rewriteError);
    const exportRecord = await createExports(id);
    return Response.json({ ...saved, rewriteError, exportId: exportRecord.id });
  } catch (error) { return jsonAuthError(error); }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const body = selectSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Invalid candidate selection." }, { status: 400 });
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id, deletedAt: null }, select: { id: true } });
    if (!project) return Response.json({ error: "Project not found." }, { status: 404 });
    const section = await prisma.manuscriptSection.findUnique({ where: { projectId_key: { projectId: id, key: body.data.sectionKey } } });
    if (!section) return Response.json({ error: "Section not found." }, { status: 404 });
    const candidates = Array.isArray(section.rewriteCandidates) ? section.rewriteCandidates as any[] : [];
    const candidate = candidates[body.data.selectedCandidate];
    const saved = await applySectionCandidate(id, section.key, body.data.selectedCandidate, candidates, undefined, candidate?.tone ?? section.rewriteTone ?? "scholar", candidate?.intensity ?? section.rewriteIntensity ?? 80, section.rewriteError);
    const exportRecord = await createExports(id);
    return Response.json({ ...saved, rewriteError: section.rewriteError, exportId: exportRecord.id });
  } catch (error) { return jsonAuthError(error); }
}
