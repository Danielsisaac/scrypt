import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
export async function GET() {
  return adminGuard(async () => {
    const projects = await prisma.project.findMany({ where: { deletedAt: null }, include: { owner: { select: { name: true, email: true } }, folder: true, package: true, payments: { select: { status: true } }, jobs: { orderBy: { createdAt: "desc" }, take: 1 }, sections: true, claims: { orderBy: { sentenceIndex: "asc" }, take: 80 } }, orderBy: { updatedAt: "desc" }, take: 500 });
    return Response.json({ projects });
  });
}
