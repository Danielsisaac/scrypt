import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getObject } from "@/lib/storage";
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return adminGuard(async () => { const { id } = await params; const archive = await prisma.archivedProject.findUnique({ where: { id } }); if (!archive) return Response.json({ error: "Archive not found." }, { status: 404 }); const bytes = await getObject(archive.storageKey); return new Response(bytes, { headers: { "content-type": "application/gzip", "content-disposition": `attachment; filename="scrypt-archive-${archive.projectId}.json.gz"`, "cache-control": "private,no-store" } }); });
}
