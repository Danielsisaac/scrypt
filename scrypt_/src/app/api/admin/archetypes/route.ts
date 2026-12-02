import { z } from "zod";
import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() { return adminGuard(async () => Response.json({ archetypes: await prisma.outlineArchetype.findMany({ orderBy: { name: "asc" } }) })); }
export async function PUT(request: Request) {
  return adminGuard(async () => {
    const body = z.object({ id: z.string().uuid(), name: z.string().min(2), disciplineTags: z.array(z.string()), template: z.unknown(), adaptationNotes: z.string(), mappingRules: z.unknown(), enabled: z.boolean() }).safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Invalid outline archetype." }, { status: 400 });
    const archetype = await prisma.outlineArchetype.update({ where: { id: body.data.id }, data: { name: body.data.name, disciplineTags: body.data.disciplineTags, template: body.data.template as object, adaptationNotes: body.data.adaptationNotes, mappingRules: body.data.mappingRules as object, enabled: body.data.enabled } });
    return Response.json({ archetype });
  });
}
