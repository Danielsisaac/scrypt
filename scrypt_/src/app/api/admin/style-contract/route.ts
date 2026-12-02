import { z } from "zod";
import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export async function GET() { return adminGuard(async () => Response.json({ contract: await prisma.styleContract.findFirst({ orderBy: { version: "desc" } }) })); }
export async function PUT(request: Request) {
  return adminGuard(async admin => {
    const body = z.object({ content: z.record(z.string(), z.unknown()) }).safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Contract must be a JSON object." }, { status: 400 });
    const version = (await prisma.styleContract.count()) + 1;
    const contract = await prisma.styleContract.create({ data: { version, content: body.data.content as Prisma.InputJsonObject, confidence: "LOW", source: "ADMIN_EDIT", acceptedBy: admin.id } });
    return Response.json({ contract });
  });
}
