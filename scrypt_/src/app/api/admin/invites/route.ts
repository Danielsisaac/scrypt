import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { sendAdminInvite } from "@/lib/mail";
import { audit } from "@/lib/audit";

export async function POST(request: Request) {
  return adminGuard(async admin => {
    const body = z.object({ email: z.email().transform(v => v.toLowerCase()) }).safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Enter a valid email." }, { status: 400 });
    const token = randomBytes(32).toString("base64url");
    const invite = await prisma.adminInvite.create({ data: { email: body.data.email, tokenHash: createHash("sha256").update(token).digest("hex"), inviterId: admin.id, expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2) } });
    await sendAdminInvite(invite.email, token);
    await audit("ADMIN_INVITE_SENT", { actorId: admin.id, details: { email: invite.email } });
    return Response.json({ ok: true, message: "Invitation sent." }, { status: 201 });
  });
}
