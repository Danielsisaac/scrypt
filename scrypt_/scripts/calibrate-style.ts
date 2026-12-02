import { readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
import { ollamaChat, parseJson } from "../src/lib/ollama";

const root = path.resolve(process.cwd(), "calibration");
const files = { human: path.join(root, "doc-a-human.docx"), original: path.join(root, "doc-c-ai-original.docx"), revised: path.join(root, "doc-b-humanized.docx") };
async function extract(file: string) {
  try { const data = await readFile(file); const result = await mammoth.extractRawText({ buffer: data }); const text = result.value.trim(); if (text.length < 100) throw new Error("Document contains too little readable text."); return text; }
  catch (error) { throw new Error(`Calibration failed: ${path.basename(file)} is missing or unreadable. ${error instanceof Error ? error.message : ""}`); }
}
function split(text: string) { const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean); const cut = Math.max(1, Math.floor(paragraphs.length * .85)); return { training: paragraphs.slice(0, cut).join("\n\n"), heldOut: paragraphs.slice(cut).join("\n\n") }; }
function pairDiff(before: string, after: string) {
  const a = before.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? []; const b = after.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [];
  const changes: Array<{ before: string; after: string }> = [];
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i].trim() !== b[i].trim()) changes.push({ before: a[i].trim(), after: b[i].trim() });
  return changes.slice(0, 60);
}
async function main() {
  const [human, original, revised] = await Promise.all(Object.values(files).map(extract));
  const parts = split(human); const transformations = pairDiff(original.slice(0, 14000), revised.slice(0, 18000));
  if (!parts.heldOut) throw new Error("Calibration requires at least two paragraphs in doc-a so a held-out slice can be kept separate.");
  const first = await ollamaChat("style", [
    { role: "system", content: "Analyze an author's academic writing style. Extract topic-stripped register rules only; do not quote, retain, or summarize source facts. Return JSON {register:string[], syntax:string[], paragraphFlow:string[], confidence:'LOW'}." },
    { role: "user", content: parts.training.slice(0, 18000) }
  ]);
  let contract = parseJson<Record<string, unknown>>(first.text);
  const diff = await ollamaChat("style", [
    { role: "system", content: "Study paired before/after academic prose edits. Extract only surface transformation patterns and failure patterns to avoid. Return JSON {transformations:string[], intensityAnchors:string[], failurePatterns:string[], guards:string[]}. Do not reproduce source sentences or factual content." },
    { role: "user", content: JSON.stringify(transformations) }
  ]);
  contract = { ...contract, ...parseJson<Record<string, unknown>>(diff.text), target: "doc-a register", confidence: "LOW", guards: ["Preserve facts, numbers, units, named entities, technical terms, and citations.", "Flag edits that do not preserve meaning.", "Check grammar and paragraph coherence.", ...((parseJson<{ guards?: string[] }>(diff.text).guards) ?? [])] };
  let validation: unknown;
  for (let round = 1; round <= 3; round += 1) {
    const sample = parts.heldOut.slice(0, 5000);
    const rewrite = await ollamaChat("style", [
      { role: "system", content: "Apply the draft style contract without changing facts. Return JSON {rewrite:string, preserved:boolean, issues:string[]}." },
      { role: "user", content: JSON.stringify({ contract, heldOutText: sample }) }
    ]);
    const review = await ollamaChat("style", [
      { role: "system", content: "Evaluate whether a style contract preserves the author's academic register without adding literary drift or jumbling sentences. Return JSON {score:number, issues:string[], refinements:string[]}." },
      { role: "user", content: JSON.stringify({ round, contract, original: sample, validationRewrite: parseJson(rewrite.text) }) }
    ]);
    validation = parseJson(review.text);
    const result = validation as { refinements?: string[] };
    if (round < 3 && result.refinements?.length) contract = { ...contract, validationRefinements: [...((contract.validationRefinements as string[] | undefined) ?? []), ...result.refinements] };
  }
  const existing = await readdir(root); const versions = existing.map(n => Number(n.match(/^style-contract\.v(\d+)\.json$/)?.[1] || 0)); const version = Math.max(0, ...versions) + 1;
  const output = { version, createdAt: new Date().toISOString(), confidence: "LOW", target: "doc-a human writing register", operation: "surface style transformation patterns learned from the supplied before/after pair", contract, validation, validationRounds: 3, dataPolicy: "This artifact contains reusable rules only; source document text is not retained." };
  await writeFile(path.join(root, `style-contract.v${version}.json`), JSON.stringify(output, null, 2), "utf8");
  console.log(`Created low-confidence style contract v${version}. Review it in the admin area before applying broadly.`);
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
