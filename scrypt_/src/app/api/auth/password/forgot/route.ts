import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/mail";

const schema = z.object({ email: z.email().transform(value => value.toLowerCase()) });
const genericMessage = "If an account exists for that email, we’ll send a password reset link shortly.";

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter a valid email address." }, { status: 400 });

  try {
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (user?.emailVerifiedAt) {
      const latestToken = await prisma.passwordResetToken.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
      if (latestToken && Date.now() - latestToken.createdAt.getTime() < 30_000) {
        return Response.json({ ok: true, message: genericMessage });
      }
      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      await prisma.$transaction([
        prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
        prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 30 * 60 * 1000) } }),
      ]);
      await sendPasswordResetEmail(user.email, user.name, token);
    }
    return Response.json({ ok: true, message: genericMessage });
  } catch (error) {
    console.error("Password reset request failed.", error);
    return Response.json({ error: "Password recovery is temporarily unavailable. Check the app logs and database migrations, then try again." }, { status: 503 });
  }
}
