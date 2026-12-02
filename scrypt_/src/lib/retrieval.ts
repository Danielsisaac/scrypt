import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ollamaEmbedding } from "@/lib/ollama";

export async function addEmbedding(passageId: string, text: string) {
  const vector = await ollamaEmbedding(text);
  if (!vector || vector.length !== 768) return;
  await prisma.$executeRaw(Prisma.sql`UPDATE "EvidencePassage" SET "embedding" = ${`[${vector.join(",")}]`}::vector WHERE "id" = ${passageId}`);
}

export async function retrievePassages(projectId: string, query: string, limit = 12) {
  const vector = await ollamaEmbedding(query).catch(() => null);
  if (vector?.length === 768) {
    try {
      const records = await prisma.$queryRaw<Array<{ id: string; passage: string; pool: "CLIENT_DOC" | "LITERATURE"; tier: string; doi: string | null; title: string | null; url: string | null; publicationYear: number | null }>>(Prisma.sql`SELECT id, passage, pool, tier, doi, title, url, "publicationYear" FROM "EvidencePassage" WHERE "projectId" = ${projectId} AND embedding IS NOT NULL ORDER BY embedding <=> ${`[${vector.join(",")}]`}::vector LIMIT ${limit}`);
      if (records.length) return records;
    } catch { /* pgvector is optional in non-Compose development; use lexical ranking below */ }
  }
  const tokens = query.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
  const passages = await prisma.evidencePassage.findMany({ where: { projectId }, select: { id: true, passage: true, pool: true, tier: true, doi: true, title: true, url: true, publicationYear: true }, take: 150 });
  return passages.map(p => ({ ...p, score: tokens.reduce((n, token) => n + (p.passage.toLowerCase().includes(token) ? 1 : 0), 0) })).sort((a, b) => b.score - a.score).slice(0, limit);
}
