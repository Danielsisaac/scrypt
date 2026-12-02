import { prisma } from "@/lib/prisma";
import { searchLiterature, verifyDoi } from "@/lib/literature";
import { ollamaChat, parseJson } from "@/lib/ollama";
import { retrievePassages, addEmbedding } from "@/lib/retrieval";
import { createExports } from "@/lib/exports";
import { audit } from "@/lib/audit";
import { sentenceLabels } from "@/lib/evidence";
import { rewriteText, type RewriteCandidate } from "@/lib/rewriter";
import { saveSectionCandidates } from "@/lib/rewrites";
import { Prisma } from "@prisma/client";
import { isDevelopmentTestEmail } from "@/lib/test-access";

type OutlineContent = { sections: Array<{ key: string; chapter: number; title: string; subsections?: string[]; targetWords?: number }> };
const writerModel = () => "writer";
const styleModel = () => "style";

export async function processOutline(projectId: string) {
  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId }, include: { package: true, files: true, answers: true, owner: { select: { email: true } } } });
  const testAccess = isDevelopmentTestEmail(project.owner.email);
  if (project.status === "LOCKED" || !project.paidAt && !testAccess) throw new Error("Outline generation is locked until payment is confirmed.");
  const existing = await prisma.outline.findFirst({ where: { projectId }, orderBy: { version: "desc" } });
  if (existing && project.status === "OUTLINE_REVIEW") return;
  if ((project.scope === "FULL_DISSERTATION" || project.scope === "SELECTED_CHAPTERS" && project.selectedChapters.some(n => n >= 3)) && project.files.length === 0) throw new Error("Upload project documents before requesting Chapters 3–5.");
  await updateJob(projectId, "OUTLINE", 5, "RUNNING");
  const archetypes = await prisma.outlineArchetype.findMany({ where: { enabled: true } });
  const features = `${project.topic} ${project.discipline || ""}`.toLowerCase();
  const archetype = archetypes.find(a => a.slug === "disease-first" && /disease|patient|clinical|health|medical/.test(features)) || archetypes.find(a => a.slug === "mechanism-first" && /mechanism|pathway|process|physiology|enzyme/.test(features)) || archetypes.find(a => a.slug === "generic") || archetypes[0];
  if (!archetype) throw new Error("Seed outline archetypes before starting a project.");
  const template = archetype.template as OutlineContent;
  const chapters = project.scope === "CHAPTERS_1_2" ? [1, 2] : project.scope === "SELECTED_CHAPTERS" ? project.selectedChapters : [1, 2, 3, 4, 5];
  const chosen = template.sections.filter(s => chapters.includes(s.chapter));
  const base = { topic: project.topic, discipline: project.discipline, degree: project.degree, scope: project.scope, sections: chosen };
  const completion = await ollamaChat(writerModel(), [
    { role: "system", content: "You design an academic dissertation outline. Return strict JSON with {sections:[{key,chapter,title,subsections:[string],targetWords:number}]}. Keep the requested chapter structure. Do not invent project results, methods, or findings. Make chapter 1 include background, problem, aim/objectives, questions or hypotheses, significance, scope and limitations where suitable." },
    { role: "user", content: JSON.stringify({ project: base, answers: project.answers.map(a => ({ question: a.question, answer: a.answer, skipped: a.skipped })), template: (archetype.template as any).sections }) }
  ], "json", characters => updateJob(projectId, "OUTLINE", Math.min(95, Math.max(5, 5 + Math.floor(characters / 20))), "RUNNING"));
  const result = parseJson<OutlineContent>(completion.text);
  const allowed = new Set(chapters);
  const validSections = Array.isArray(result.sections) ? result.sections.filter(s => allowed.has(s.chapter) && s.title?.trim()) : [];
  if (!validSections.length) throw new Error("The model returned an empty or invalid outline.");
  const version = (await prisma.outline.count({ where: { projectId } })) + 1;
  const total = project.targetWords || project.package?.maxWords || 10000;
  const sections = validSections.map((s, i) => ({ ...s, key: s.key || `ch${s.chapter}-${slug(s.title)}`, targetWords: Math.floor(total / validSections.length) + (i < total % validSections.length ? 1 : 0) }));
  if (new Set(sections.map(s => s.key)).size !== sections.length) throw new Error("The model returned duplicate outline section keys.");
  await prisma.$transaction(async tx => {
    await tx.outline.create({ data: { projectId, version, content: { ...result, sections }, status: "CLIENT_REVIEW" } });
    await tx.manuscriptSection.createMany({ data: sections.map(s => ({ projectId, key: s.key, title: s.title, chapter: s.chapter, targetWords: s.targetWords })) });
    await tx.project.update({ where: { id: projectId }, data: { status: "OUTLINE_REVIEW" } });
  });
  await updateJob(projectId, "OUTLINE", 100, "COMPLETED"); await audit("OUTLINE_READY_FOR_CLIENT", { projectId, details: { archetype: archetype.slug, version } });
}

export async function processIntake(projectId: string, fileId: string) {
  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId }, include: { files: true, answers: true } });
  const files = project.files.filter(f => f.extractedText);
  if (!files.length) throw new Error("Upload a readable project document before follow-up questions can be prepared.");
  const snippets = files.map(f => ({ file: f.fileName, text: f.extractedText!.slice(0, 16000) }));
  const result = await ollamaChat(writerModel(), [
    { role: "system", content: "Review client project documents and prepare only follow-up questions needed to write the requested dissertation chapters accurately. Do not ask for facts already present in the files or prior answers. Return JSON {questions:[{key:string,question:string,reason:string,required:boolean}]}. Keep questions clear and concise. It is okay for every answer to be skipped; skipped facts must not be invented." },
    { role: "user", content: JSON.stringify({ topic: project.topic, scope: project.scope, degree: project.degree, chapters: project.selectedChapters, documents: snippets, priorAnswers: project.answers.map(a => ({ question: a.question, answer: a.answer, skipped: a.skipped })) }) }
  ]);
  const parsed = parseJson<{ questions: Array<{ key: string; question: string; reason: string; required: boolean }> }>(result.text);
  const existing = Array.isArray(project.interviewQuestions) ? project.interviewQuestions as Array<{ key: string }> : [];
  const merged = [...existing.filter(q => !parsed.questions.some(n => n.key === q.key)), ...parsed.questions];
  await prisma.project.update({ where: { id: projectId }, data: { interviewQuestions: merged } });
  const key = `intake:${projectId}:${fileId}`;
  await prisma.generationJob.updateMany({ where: { idempotencyKey: key }, data: { stage: "FOLLOW_UP_QUESTIONS", progress: 100, status: "COMPLETED", completedAt: new Date() } });
  await logModelUsage(projectId, writerModel(), "document-follow-up", result.promptTokens, result.outputTokens);
  await audit("DOCUMENT_FOLLOW_UP_QUESTIONS_READY", { projectId, details: { questionCount: merged.length } });
}

export async function processWriting(projectId: string) {
  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId }, include: { files: true, answers: true, outlines: { orderBy: { version: "desc" }, take: 1 }, package: true, owner: { select: { email: true } } } });
  const testAccess = isDevelopmentTestEmail(project.owner.email);
  if ((!project.paidAt && !testAccess) || !project.clientApprovedAt || !["OUTLINE_APPROVED", "GENERATING"].includes(project.status)) throw new Error("Drafting requires a paid project and client-approved outline.");
  if ((project.scope === "FULL_DISSERTATION" || project.scope === "SELECTED_CHAPTERS" && project.selectedChapters.some(n => n >= 3)) && !project.files.length) throw new Error("Chapter 3–5 drafting requires client project documents.");
  await prisma.project.update({ where: { id: projectId }, data: { status: "GENERATING" } }); await updateJob(projectId, "RETRIEVAL", 5, "RUNNING");
  const outline = project.outlines[0]?.content as OutlineContent | undefined; if (!outline?.sections) throw new Error("Approved outline is missing.");
  const contract = await prisma.styleContract.findFirst({ orderBy: { version: "desc" } });
  const allSections = await prisma.manuscriptSection.findMany({ where: { projectId }, orderBy: [{ chapter: "asc" }, { key: "asc" }] });
  let completed = 0;
  for (const section of allSections) {
    if (section.status === "COMPLETE") { completed += 1; continue; }
    const sectionNumber = completed + 1;
    const sectionBase = 10 + Math.floor(completed / Math.max(allSections.length, 1) * 75);
    const sectionProgress = async (characters: number) => {
      const sectionRange = 75 / Math.max(allSections.length, 1);
      const estimatedTargetCharacters = Math.max(1200, (section.targetWords ?? 0) * 6);
      const generatedFraction = Math.min(0.8, characters / estimatedTargetCharacters * 0.8);
      const percent = Math.min(89, sectionBase + Math.floor(sectionRange * generatedFraction));
      await updateJob(projectId, `WRITING_SECTION_${sectionNumber}_OF_${allSections.length}`, percent, "RUNNING");
    };
    await updateJob(projectId, `FINDING_EVIDENCE_${sectionNumber}_OF_${allSections.length}`, sectionBase, "RUNNING");
    const query = `${project.topic}. ${section.title}. ${section.title} ${project.discipline || ""}`;
    const found = await searchLiterature(query, project.minPublicationYear, project.maxPublicationYear);
    for (const paper of found.slice(0, 8)) {
      if (!paper.doi) continue;
      let metadata: Record<string, unknown> | null = null;
      try { metadata = await verifyDoi(paper.doi); } catch { continue; }
      if (!metadata) continue;
      const year = paper.year;
      if (year !== null && (project.minPublicationYear && year < project.minPublicationYear || project.maxPublicationYear && year > project.maxPublicationYear)) continue;
      const exists = await prisma.evidencePassage.findFirst({ where: { projectId, doi: paper.doi, pool: "LITERATURE" } }); if (exists) continue;
      const tier = paper.source === "Europe PMC" && paper.oaUrl && paper.abstract.length > 1800 || paper.oaUrl && paper.abstract.length > 3000 ? "OA_FULL_TEXT" : "ABSTRACT";
      const passage = await prisma.evidencePassage.create({ data: { projectId, pool: "LITERATURE", tier, sourceId: paper.source, doi: paper.doi, title: paper.title, authors: paper.authors, publicationYear: year, url: paper.oaUrl || paper.url, license: paper.license, passage: paper.abstract.slice(0, 50000) } });
      await addEmbedding(passage.id, paper.abstract.slice(0, 6000)).catch(() => undefined);
      await prisma.usageEntry.create({ data: { projectId, provider: paper.source, operation: "literature-search", inputUnits: 1, outputUnits: 1 } });
    }
    const passages = await retrievePassages(projectId, query, 14);
    const evidence = passages.map(p => ({ id: p.id, pool: p.pool, tier: p.tier, doi: p.doi, title: p.title, year: p.publicationYear, passage: p.passage.slice(0, 1800) }));
    if (!evidence.length) { await prisma.manuscriptSection.update({ where: { projectId_key: { projectId, key: section.key } }, data: { status: "NEEDS_EVIDENCE", content: "No retrieved evidence supports this section yet." } }); completed += 1; await updateJob(projectId, "WRITING", Math.min(90, 10 + Math.round(completed / allSections.length * 75)), "RUNNING"); continue; }
    const draft = await ollamaChat(writerModel(), [
      { role: "system", content: "Write an academic dissertation section using ONLY the provided evidence passages. Return JSON {sentences:[{text:string,evidenceIds:string[]}]}. Every factual sentence needs one or more evidence IDs. Do not invent numbers, quotations, methods, results, or sources. Use a restrained academic register. Do not cite a source without its DOI." },
      { role: "user", content: JSON.stringify({ topic: project.topic, degree: project.degree, section: { title: section.title, targetWords: section.targetWords }, answers: project.answers.map(a => ({ question: a.question, answer: a.answer, skipped: a.skipped })), evidence }) }
    ], "json", sectionProgress);
    await logModelUsage(projectId, writerModel(), "section-draft", draft.promptTokens, draft.outputTokens);
    const output = parseJson<{ sentences: Array<{ text: string; evidenceIds: string[] }> }>(draft.text);
    const accepted: Array<{ sentence: string; pool: "CLIENT_DOC" | "LITERATURE"; evidenceIds: string[] }> = [];
    let index = 0;
    for (const item of output.sentences ?? []) {
      const text = item.text?.trim(); if (!text || !item.evidenceIds?.length) continue;
      const linked = evidence.filter(e => item.evidenceIds.includes(e.id) && (e.pool === "CLIENT_DOC" || e.doi)); if (!linked.length) continue;
      if (linked.some(e => e.pool === "LITERATURE" && !e.doi)) continue;
      const check = await ollamaChat(styleModel(), [
        { role: "system", content: "You verify claim support, not writing quality. Return JSON {supported:boolean, reason:string}. Determine whether the exact sentence is directly supported by the cited passages. Treat unsupported, ambiguous, and partially supported claims as false." },
        { role: "user", content: JSON.stringify({ sentence: text, evidence: linked.map(p => ({ id: p.id, passage: p.passage })) }) }
      ]);
      await logModelUsage(projectId, styleModel(), "support-check", check.promptTokens, check.outputTokens);
      const verdict = parseJson<{ supported: boolean; reason: string }>(check.text);
      if (!verdict.supported) { await prisma.claim.create({ data: { projectId, sectionKey: section.key, sentenceIndex: index++, sentence: text, pool: linked[0].pool, supportStatus: "DROPPED_UNSUPPORTED", verification: { reason: verdict.reason } } }); continue; }
      const pool = linked.every(p => p.pool === "CLIENT_DOC") ? "CLIENT_DOC" : "LITERATURE";
      accepted.push({ sentence: text, pool, evidenceIds: linked.map(p => p.id) });
    }
    await updateJob(projectId, `CHECKING_SECTION_${sectionNumber}_OF_${allSections.length}`, Math.min(89, sectionBase + Math.floor(75 / allSections.length * 0.8)), "RUNNING");
    const styleText = await stylePass(accepted.map(x => x.sentence), contract?.content);
    const styled = accepted.map((item, i) => preserveLocked(item.sentence, styleText[i] || item.sentence));
    const originalText = styled.map(item => item.text).join("\n\n");
    let rewriteCandidates: RewriteCandidate[];
    let rewriteError: string | null = null;
    try {
      rewriteCandidates = await rewriteText(originalText, "scholar", 80);
    } catch (error) {
      rewriteCandidates = [];
      rewriteError = error instanceof Error ? error.message : "The rewrite service is unavailable.";
    }
    const fallbackCandidate = { text: originalText, tone: "scholar", intensity: 80, changeRatio: 0, score: 0, flaggedSentences: [], warnings: ["Original text retained because rewriting failed."] };
    let selectedCandidate = rewriteCandidates[0] ?? fallbackCandidate;
    const rewrittenSentences = splitRewriteSentences(selectedCandidate.text);
    if (rewrittenSentences.length !== accepted.length) {
      rewriteError = "The rewrite changed the section sentence structure; the original text was retained.";
      rewriteCandidates = [];
      selectedCandidate = fallbackCandidate;
    }
    const selectedText = selectedCandidate.text;
    const currentClaims = await prisma.claim.findMany({ where: { projectId, sectionKey: section.key, supportStatus: "DROPPED_UNSUPPORTED" } });
    index = currentClaims.length;
    for (let i = 0; i < accepted.length; i += 1) {
      const item = accepted[i];
      const claim = await prisma.claim.create({ data: {
        projectId, sectionKey: section.key, sentenceIndex: index++,
        sentence: rewrittenSentences.length === accepted.length ? rewrittenSentences[i] : styled[i].text,
        pool: item.pool,
        supportStatus: styled[i].unsafe ? "STYLE_FLAGGED" : "SUPPORTED",
        verification: styled[i].unsafe ? { styleFlag: "Protected content changed; original retained." } : { verified: true },
        evidence: { create: item.evidenceIds.map(passageId => ({ passage: { connect: { id: passageId } } })) },
      } });
      void claim;
    }
    if (accepted.length) await saveSectionCandidates(projectId, section.key, originalText, rewriteCandidates.length ? rewriteCandidates : [fallbackCandidate], "scholar", 80);
    await prisma.manuscriptSection.update({ where: { projectId_key: { projectId, key: section.key } }, data: { content: selectedText, status: accepted.length ? "COMPLETE" : "NEEDS_REVIEW", originalContent: originalText, rewriteError } });
    completed += 1; await updateJob(projectId, "WRITING", Math.min(90, 10 + Math.round(completed / allSections.length * 75)), "RUNNING");
  }
  await updateJob(projectId, "ASSEMBLY", 92, "RUNNING");
  const exportRecord = await createExports(projectId);
  const missing = await prisma.manuscriptSection.count({ where: { projectId, status: { not: "COMPLETE" } } });
  await prisma.project.update({ where: { id: projectId }, data: { status: missing ? "REVIEW_READY" : "COMPLETE" } });
  await updateJob(projectId, "EXPORT", 100, "COMPLETED"); await audit("MANUSCRIPT_READY", { projectId, details: { exportId: exportRecord.id, sectionsNeedingReview: missing } });
}

export async function processExport(projectId: string) { await createExports(projectId); }

export async function processStyleFeedback(feedbackId: string) {
  const feedback = await prisma.styleFeedback.findUnique({ where: { id: feedbackId } });
  if (!feedback || feedback.status === "PROCESSED") return;
  const current = await prisma.styleContract.findFirst({ orderBy: { version: "desc" } });
  const completion = await ollamaChat(styleModel(), [
    { role: "system", content: "Update an academic house-style contract using one explicitly admin-accepted revision. Extract only reusable surface-prose preferences; do not retain names, topics, facts, data, entities, or sentences from the manuscript. Return JSON {register:string[], transformations:string[], guards:string[], confidence:'LOW'}" },
    { role: "user", content: JSON.stringify({ contract: current?.content ?? {}, before: feedback.original, acceptedRevision: feedback.accepted }) }
  ]);
  const update = parseJson<Record<string, unknown>>(completion.text);
  const version = (await prisma.styleContract.count()) + 1;
  await prisma.styleContract.create({ data: { version, content: update as Prisma.InputJsonObject, confidence: "LOW", source: "ADMIN_ACCEPTED_EDIT", acceptedBy: feedback.adminId } });
  await prisma.styleFeedback.update({ where: { id: feedbackId }, data: { status: "PROCESSED", processedAt: new Date() } });
  await audit("STYLE_PROFILE_UPDATED_FROM_ADMIN_EDIT", { actorId: feedback.adminId, projectId: feedback.projectId, details: { version } });
}

async function stylePass(sentences: string[], contract: unknown) {
  if (!sentences.length) return [];
  try { const result = await ollamaChat(styleModel(), [
    { role: "system", content: "Apply the Scrypt academic writing style contract to the supplied sentences. Preserve facts, numbers, entities, technical terms, units, and citations exactly. Do not change meaning. Return JSON {sentences:[string]}. If unsure, return the original sentence." },
    { role: "user", content: JSON.stringify({ contract: contract || { register: ["clear academic prose", "precise claims", "moderate sentence length"], confidence: "LOW" }, sentences }) }
  ]);
  const rewritten = parseJson<{ sentences: string[] }>(result.text).sentences;
  return Array.isArray(rewritten) && rewritten.length === sentences.length ? rewritten : sentences;
  } catch { return sentences; }
}
function preserveLocked(original: string, candidate: string) {
  const locked = original.match(/\b\d+(?:[.,]\d+)?(?:\s?(?:%|kg|mg|cm|mm|mL|°C|years?|months?|days?))?\b|\b[A-Z][A-Za-z-]+(?:\s+[A-Z][A-Za-z-]+){0,3}\b|https?:\/\/\S+|\[[^\]]+\]/g) ?? [];
  const unsafe = locked.some(token => !candidate.includes(token)); return { text: unsafe ? original : candidate, unsafe };
}
async function updateJob(projectId: string, stage: string, progress: number, status: "RUNNING" | "COMPLETED" | "FAILED") {
  const key = stage === "OUTLINE" ? `outline:${projectId}` : `write:${projectId}`;
  const isAttemptStart = status === "RUNNING" && progress === 5 && (stage === "OUTLINE" || stage === "RETRIEVAL");
  await prisma.generationJob.upsert({ where: { idempotencyKey: key }, create: { projectId, idempotencyKey: key, kind: stage === "OUTLINE" ? "OUTLINE" : "WRITE", stage, progress, status, attempts: 1, startedAt: status === "RUNNING" ? new Date() : undefined, completedAt: status === "COMPLETED" ? new Date() : undefined }, update: { stage, progress, status, attempts: { increment: isAttemptStart ? 1 : 0 }, startedAt: isAttemptStart ? new Date() : undefined, completedAt: status === "COMPLETED" ? new Date() : undefined, error: null } });
}
async function logModelUsage(projectId: string, provider: string, operation: string, inputUnits: number, outputUnits: number) { await prisma.usageEntry.create({ data: { projectId, provider, operation, inputUnits, outputUnits } }); }
function slug(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function splitRewriteSentences(text: string) { return text.match(/[^.!?]+(?:[.!?]+["')\]]*)?(?:\s+|$)/g)?.map(sentence => sentence.trim()).filter(Boolean) ?? []; }
