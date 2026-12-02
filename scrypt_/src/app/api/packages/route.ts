import { prisma } from "@/lib/prisma";
export async function GET() { return Response.json({ packages: await prisma.package.findMany({ where: { enabled: true }, orderBy: [{ scope: "asc" }, { degree: "asc" }] }) }); }
