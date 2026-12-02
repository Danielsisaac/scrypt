import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
export async function GET() { return adminGuard(async () => Response.json({ archives: await prisma.archivedProject.findMany({ orderBy: { archivedAt: "desc" }, take: 500 }) })); }
