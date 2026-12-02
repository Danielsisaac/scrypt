import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { archiveProject } from "@/lib/archive";
import { audit } from "@/lib/audit";
import { z } from "zod";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { const user = await requireUser(); const { id } = await params; const body = z.object({ name: z.string().trim().min(1).max(80) }).safeParse(await request.json().catch(() => null)); if (!body.success) return Response.json({ error: "Enter a folder name." }, { status: 400 }); const folder = await prisma.folder.updateMany({ where: { id, userId: user.id, deletedAt: null }, data: { name: body.data.name } }); return folder.count ? Response.json({ ok: true }) : Response.json({ error: "Folder not found." }, { status: 404 }); }
  catch (e) { return jsonAuthError(e); }
}
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(); const { id } = await params;
    const folder = await prisma.folder.findFirst({ where: { id, userId: user.id, deletedAt: null }, include: { projects: { where: { deletedAt: null }, include: { files: true, sections: true, outlines: true, answers: true, claims: { include: { evidence: { include: { passage: true } } } }, payments: true, jobs: true, audits: true, reviewActions: true, exports: true } } } });
    if (!folder) return Response.json({ error: "Folder not found." }, { status: 404 });
    for (const project of folder.projects) { await archiveProject(project); await prisma.project.update({ where: { id: project.id }, data: { deletedAt: new Date(), archivedAt: new Date() } }); }
    await prisma.folder.update({ where: { id }, data: { deletedAt: new Date() } }); await audit("FOLDER_ARCHIVED_AND_DELETED", { actorId: user.id, details: { folderId: id, projectCount: folder.projects.length } });
    return Response.json({ ok: true, message: "Folder removed. Its projects are retained in the admin-only archive." });
  } catch (e) { return jsonAuthError(e); }
}
