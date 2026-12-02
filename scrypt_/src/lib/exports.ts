import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from "docx";
import { prisma } from "@/lib/prisma";
import { putObject } from "@/lib/storage";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Cite } from "@citation-js/core";
import "@citation-js/plugin-csl";
const exec = promisify(execFile);

export async function createExports(projectId: string) {
  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId }, include: { sections: { orderBy: [{ chapter: "asc" }, { key: "asc" }] }, claims: { include: { evidence: { include: { passage: true } } } } } });
  const cited = new Map<string, { title: string; doi: string; year: number | null; authors: string[] }>();
  for (const claim of project.claims) for (const edge of claim.evidence) { const p = edge.passage; if (p.doi && p.pool === "LITERATURE") cited.set(p.doi, { title: p.title || "Untitled work", doi: p.doi, year: p.publicationYear, authors: p.authors }); }
  const children: Paragraph[] = [new Paragraph({ text: project.title, heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER }), new Paragraph({ text: project.topic, alignment: AlignmentType.CENTER }), new Paragraph({ text: "" })];
  let previousChapter = 0;
  for (const section of project.sections) {
    children.push(new Paragraph({ text: section.title, heading: section.chapter !== previousChapter ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2 }));
    previousChapter = section.chapter;
    const claims = project.claims.filter(c => c.sectionKey === section.key).sort((a, b) => a.sentenceIndex - b.sentenceIndex);
    if (claims.length) {
      for (const claim of claims) {
        const dois = claim.evidence.map(e => e.passage.doi).filter(Boolean) as string[];
        const refs = dois.map(doi => { const item = cited.get(doi); return item ? ` (${item.authors[0]?.split(" ").at(-1) || "Source"}, ${item.year || "n.d."})` : ""; }).join("");
        children.push(new Paragraph({ children: [new TextRun(claim.sentence + refs + " "), new TextRun({ text: `[${claim.pool}]`, size: 16, color: "66736E" })] }));
      }
    } else if (section.content) for (const line of section.content.split(/\n\n/).filter(Boolean)) children.push(new Paragraph(line));
  }
  children.push(new Paragraph({ text: "References", heading: HeadingLevel.HEADING_1 }));
  const style = cslStyle(project.citationStyle);
  const references = Array.from(cited.values()).map(item => ({ id: item.doi, type: "article-journal", title: item.title, DOI: item.doi, URL: `https://doi.org/${item.doi}`, author: item.authors.map(name => { const bits = name.trim().split(/\s+/); return { given: bits.slice(0, -1).join(" "), family: bits.at(-1) || name }; }), issued: item.year ? { "date-parts": [[item.year]] } : undefined }));
  if (references.length) {
    const bibliography = new Cite(references).format("bibliography", { format: "text", style, lang: "en-US" });
    for (const entry of bibliography.split(/\n+/).map((value: string) => value.trim()).filter(Boolean)) children.push(new Paragraph({ text: entry }));
  }
  const buffer = await Packer.toBuffer(new Document({ sections: [{ children }] }));
  const version = (await prisma.projectExport.count({ where: { projectId } })) + 1;
  const docxKey = `exports/${project.ownerId}/${projectId}/v${version}.docx`; await putObject(docxKey, buffer, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  let pdfKey: string | undefined;
  try {
    const dir = await mkdtemp(path.join(tmpdir(), "scrypt-export-")); const input = path.join(dir, "manuscript.docx"); await writeFile(input, buffer);
    await exec(process.env.LIBREOFFICE_BIN || "soffice", ["--headless", "--convert-to", "pdf", "--outdir", dir, input], { timeout: 120000 });
    const pdf = await readFile(path.join(dir, "manuscript.pdf")); pdfKey = `exports/${project.ownerId}/${projectId}/v${version}.pdf`; await putObject(pdfKey, pdf, "application/pdf");
  } catch (e) { console.warn("PDF conversion unavailable; DOCX export was saved.", e); }
  const record = await prisma.projectExport.create({ data: { projectId, version, docxKey, pdfKey } });
  return record;
}

function cslStyle(style: string) {
  const value = style.toLowerCase();
  if (value.includes("vancouver") || value.includes("ieee")) return "vancouver";
  if (value.includes("harvard") || value.includes("chicago")) return "harvard1";
  return "apa";
}

function formatReference(item: { title: string; doi: string; year: number | null; authors: string[] }, style: string) {
  const authors = item.authors.length ? item.authors.join(", ") : "Author not available";
  const doi = `https://doi.org/${item.doi}`;
  if (style.includes("vancouver")) return `${authors}. ${item.title}. ${item.year ?? ""}. doi:${item.doi}.`;
  if (style.includes("mla")) return `${authors}. “${item.title}.” ${item.year ?? "n.d."}. ${doi}.`;
  if (style.includes("ieee")) return `${authors}, “${item.title},” ${item.year ?? "n.d."}. doi: ${item.doi}.`;
  if (style.includes("chicago")) return `${authors}. “${item.title}.” ${item.year ?? "n.d."}. ${doi}.`;
  return `${authors} (${item.year ?? "n.d."}). ${item.title}. ${doi}`;
}
