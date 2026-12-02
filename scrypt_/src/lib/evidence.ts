import { prisma } from "@/lib/prisma";

export async function createClientPassages(projectId: string, fileId: string, text: string) {
  const chunks = text.split(/\n\s*\n/).map(s => s.trim()).filter(s => s.length > 60).flatMap(paragraph => {
    const sentences = paragraph.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [paragraph]; const out: string[] = []; let buf = "";
    for (const sentence of sentences) { if ((buf + sentence).length > 1200 && buf) { out.push(buf.trim()); buf = ""; } buf += `${sentence} `; }
    if (buf.trim()) out.push(buf.trim()); return out;
  });
  for (let i = 0; i < chunks.length; i += 1) await prisma.evidencePassage.create({ data: { projectId, fileId, pool: "CLIENT_DOC", tier: "CLIENT_DOCUMENT", passage: chunks[i] } });
  return chunks.length;
}

export function sentenceLabels(text: string, pool: "CLIENT_DOC" | "LITERATURE") {
  return (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? []).map(sentence => ({ sentence: sentence.trim(), pool }));
}
