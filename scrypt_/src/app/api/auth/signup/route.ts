import { randomBytes, createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/mail";
import { audit } from "@/lib/audit";

const schema = z.object({ name: z.string().trim().min(2).max(100), email: z.email().transform(v => v.toLowerCase()), password: z.string().min(10).max(128) });
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter a name, valid email, and password of at least 10 characters." }, { status: 400 });
  const { name, email, password } = parsed.data;
  if (await prisma.user.findUnique({ where: { email } })) return Response.json({ error: "An account with this email already exists." }, { status: 409 });
  const user = await prisma.user.create({ data: { name, email, passwordHash: await hash(password, 12), role: "CLIENT" } });
  const token = randomBytes(32).toString("base64url");
  await prisma.emailVerification.create({ data: { userId: user.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24) } });
  await sendVerificationEmail(email, name, token).catch(async () => {
    if (process.env.NODE_ENV === "production") throw new Error("Email delivery failed. Please try again or contact support.");
    console.warn("Verification email could not be sent. Inspect Mailpit at http://localhost:8025.");
  });
  await audit("USER_SIGNED_UP", { actorId: user.id });
  return Response.json({ ok: true, message: "Check your email for a verification link, then return here to log in." }, { status: 201 });
}
