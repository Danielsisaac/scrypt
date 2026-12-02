import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const body = z.object({ token: z.string().min(20), name: z.string().min(2).max(100), password: z.string().min(12).max(128) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Enter your name and a password of at least 12 characters." }, { status: 400 });
  const tokenHash = createHash("sha256").update(body.data.token).digest("hex");
  const invite = await prisma.adminInvite.findUnique({ where: { tokenHash } });
  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) return Response.json({ error: "This invitation is invalid or expired." }, { status: 400 });
  if (await prisma.user.findUnique({ where: { email: invite.email } })) return Response.json({ error: "An account already exists for this email." }, { status: 409 });
  await prisma.$transaction([prisma.user.create({ data: { name: body.data.name, email: invite.email, passwordHash: await hash(body.data.password, 12), role: "ADMIN", emailVerifiedAt: new Date() } }), prisma.adminInvite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } })]);
  return Response.json({ ok: true, message: "Admin account created. Log in and enroll MFA." }, { status: 201 });
}
