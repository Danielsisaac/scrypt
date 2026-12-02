import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const schema = z.object({ token: z.string().min(20), password: z.string().min(10).max(128), confirmPassword: z.string().min(10).max(128) }).refine(data => data.password === data.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match." });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message || "Enter matching passwords of at least 10 characters." }, { status: 400 });

  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const token = await prisma.passwordResetToken.findFirst({ where: { tokenHash, expiresAt: { gt: new Date() } } });
  if (!token) return Response.json({ error: "This password reset link is invalid or expired. Request a new one." }, { status: 400 });

  const passwordHash = await hash(parsed.data.password, 12);
  const changed = await prisma.$transaction(async tx => {
    const consumed = await tx.passwordResetToken.deleteMany({ where: { id: token.id, expiresAt: { gt: new Date() } } });
    if (consumed.count !== 1) return false;
    await tx.user.update({ where: { id: token.userId }, data: { passwordHash } });
    await tx.passwordResetToken.deleteMany({ where: { userId: token.userId } });
    return true;
  });
  if (!changed) return Response.json({ error: "This password reset link is invalid or expired. Request a new one." }, { status: 400 });
  return Response.json({ ok: true, message: "Your password has been changed. Return to Scrypt to log in." });
}
