import { z } from "zod";
import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";

export async function GET() { return adminGuard(async () => Response.json({ settings: await prisma.modelSetting.findMany({ orderBy: { slot: "asc" } }) })); }
export async function PUT(request: Request) {
  return adminGuard(async admin => {
    const body = z.object({ slot: z.enum(["writer", "style", "embedding"]), modelName: z.string().trim().min(1).max(120), baseUrl: z.string().url().optional().or(z.literal("")) }).safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Enter a valid local model name and base URL." }, { status: 400 });
    if (body.data.baseUrl) { const u = new URL(body.data.baseUrl); if (u.protocol !== "http:" && u.protocol !== "https:") return Response.json({ error: "Use an HTTP or HTTPS Ollama endpoint." }, { status: 400 }); }
    const setting = await prisma.modelSetting.upsert({ where: { slot: body.data.slot }, create: { ...body.data, provider: "OLLAMA", baseUrl: body.data.baseUrl || null }, update: { ...body.data, provider: "OLLAMA", baseUrl: body.data.baseUrl || null } });
    await audit("MODEL_SETTING_UPDATED", { actorId: admin.id, details: { slot: setting.slot, modelName: setting.modelName } });
    return Response.json({ setting });
  });
}
