import { prisma } from "@/lib/prisma";
import type { RewriteCandidate } from "@/lib/rewriter";

export async function saveSectionCandidates(projectId: string, sectionKey: string, originalText: string, candidates: RewriteCandidate[], tone: string, intensity: number) {
  const section = await prisma.manuscriptSection.findUniqueOrThrow({ where: { projectId_key: { projectId, key: sectionKey } } });
  const claims = await prisma.claim.findMany({ where: { projectId, sectionKey, supportStatus: { not: "DROPPED_UNSUPPORTED" } }, orderBy: { sentenceIndex: "asc" } });
  const ranked = candidates.length ? candidates : [{ text: originalText, tone, intensity, changeRatio: 0, score: 0, flaggedSentences: [], warnings: [] }];
  const result = await applySectionCandidate(projectId, sectionKey, 0, ranked, originalText, tone, intensity, null, claims);
  return { ...result, section };
}

export async function applySectionCandidate(projectId: string, sectionKey: string, selectedCandidate: number, candidates: RewriteCandidate[], originalText?: string, tone?: string, intensity?: number, rewriteError?: string | null, knownClaims?: Array<{ id: string; sentenceIndex: number }>) {
  const candidate = candidates[selectedCandidate];
  if (!candidate) throw new Error("The selected rewrite candidate is unavailable.");
  const claims = knownClaims ?? await prisma.claim.findMany({ where: { projectId, sectionKey, supportStatus: { not: "DROPPED_UNSUPPORTED" } }, orderBy: { sentenceIndex: "asc" } });
  const sentences = splitRewriteSentences(candidate.text);
  if (sentences.length !== claims.length) throw new Error("The rewrite candidate does not match the manuscript sentence structure.");
  await prisma.$transaction([
    prisma.manuscriptSection.update({ where: { projectId_key: { projectId, key: sectionKey } }, data: {
      ...(originalText !== undefined ? { originalContent: originalText } : {}),
      content: candidate.text,
      rewriteCandidates: candidates as any,
      selectedCandidate,
      ...(tone !== undefined ? { rewriteTone: tone } : {}),
      ...(intensity !== undefined ? { rewriteIntensity: intensity } : {}),
      rewriteError: rewriteError ?? null,
    } }),
    ...claims.map((claim, index) => prisma.claim.update({ where: { id: claim.id }, data: { sentence: sentences[index] } })),
  ]);
  return { candidate, candidates, selectedCandidate };
}

function splitRewriteSentences(text: string) {
  return (text.match(/[^.!?]+(?:[.!?]+["')\]]*)?(?:\s+|$)/g) ?? []).map(sentence => sentence.trim()).filter(Boolean);
}
