import { z } from "zod";
import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({ name: z.string().trim().min(1).max(80) });
export async function GET() {
  try { const user = await requireUser(); const folders = await prisma.folder.findMany({ where: { userId: user.id, deletedAt: null }, include: { projects: { where: { deletedAt: null }, select: { id: true, title: true, topic: true, status: true, updatedAt: true } } }, orderBy: { updatedAt: "desc" } }); return Response.json({ folders }); }
  catch (e) { return jsonAuthError(e); }
}
export async function POST(request: Request) {
  try { const user = await requireUser(); const parsed = schema.safeParse(await request.json().catch(() => null)); if (!parsed.success) return Response.json({ error: "Enter a folder name." }, { status: 400 }); const folder = await prisma.folder.create({ data: { userId: user.id, name: parsed.data.name } }); return Response.json({ folder }, { status: 201 }); }
  catch (e) { return jsonAuthError(e); }
}
