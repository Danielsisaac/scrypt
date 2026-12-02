import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const { token } = await request.json().catch(() => ({}));
  if (typeof token !== "string" || token.length < 20) return Response.json({ error: "Verification link is invalid." }, { status: 400 });
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const record = await prisma.emailVerification.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!record || record.expiresAt < new Date()) return Response.json({ error: "This verification link has expired. Request a new one." }, { status: 400 });
  await prisma.$transaction([prisma.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date() } }), prisma.emailVerification.delete({ where: { id: record.id } })]);
  return Response.json({ ok: true, message: "Email verified. Please log in to continue." });
}
