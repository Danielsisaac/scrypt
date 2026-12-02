import { z } from "zod";
import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";

const schema = z.object({ answers: z.array(z.object({ key: z.string().min(1).max(100), question: z.string().min(1).max(500), answer: z.string().max(10000).nullable().optional(), skipped: z.boolean().default(false), required: z.boolean().default(false) })).max(50) });
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { const user = await requireUser(); const { id } = await params; const project = await prisma.project.findFirst({ where: { id, ownerId: user.id, deletedAt: null }, select: { id: true, interviewQuestions: true, answers: true } }); return project ? Response.json(project) : Response.json({ error: "Project not found." }, { status: 404 }); }
  catch (e) { return jsonAuthError(e); }
}
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(); const { id } = await params; const project = await prisma.project.findFirst({ where: { id, ownerId: user.id, deletedAt: null } }); if (!project) return Response.json({ error: "Project not found." }, { status: 404 });
    const body = schema.safeParse(await request.json().catch(() => null)); if (!body.success) return Response.json({ error: "Invalid interview answers." }, { status: 400 });
    const questions = Array.isArray(project.interviewQuestions) ? project.interviewQuestions as Array<{ key: string; question: string; required?: boolean }> : [];
    const allowed = new Set(questions.map(q => q.key));
    for (const item of body.data.answers) {
      if (allowed.size && !allowed.has(item.key)) continue;
      if (item.required && item.skipped) continue;
      await prisma.interviewAnswer.upsert({ where: { projectId_questionKey: { projectId: id, questionKey: item.key } }, create: { projectId: id, questionKey: item.key, question: item.question, answer: item.answer ?? null, skipped: item.skipped }, update: { answer: item.answer ?? null, skipped: item.skipped } });
    }
    await audit("PROJECT_INTERVIEW_UPDATED", { actorId: user.id, projectId: id });
    return Response.json({ ok: true });
  } catch (e) { return jsonAuthError(e); }
}
