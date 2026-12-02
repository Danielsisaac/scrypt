import { z } from "zod";
import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const schema = z.object({ name: z.string().min(2).max(100), scope: z.enum(["CHAPTERS_1_2", "FULL_DISSERTATION", "SELECTED_CHAPTERS"]), degree: z.enum(["BACHELORS", "MASTERS", "PHD"]), maxWords: z.number().int().min(1000).max(200000), maxChapters: z.number().int().min(1).max(5), priceNgnMinor: z.number().int().min(1).nullable(), priceUsdMinor: z.number().int().min(1).nullable(), enabled: z.boolean() });
export async function GET() { return adminGuard(async () => Response.json({ packages: await prisma.package.findMany({ orderBy: [{ scope: "asc" }, { degree: "asc" }] }) })); }
export async function POST(request: Request) {
  return adminGuard(async admin => {
    const body = schema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Invalid package configuration.", details: body.error.flatten() }, { status: 400 });
    if (body.data.enabled && !body.data.priceNgnMinor && !body.data.priceUsdMinor) return Response.json({ error: "Add a price in NGN or USD before enabling this package." }, { status: 400 });
    const pkg = await prisma.package.upsert({ where: { scope_degree: { scope: body.data.scope, degree: body.data.degree } }, create: body.data, update: body.data });
    await prisma.auditEvent.create({ data: { actorId: admin.id, event: "PACKAGE_CONFIGURED", details: { packageId: pkg.id } } });
    return Response.json({ package: pkg });
  });
}
