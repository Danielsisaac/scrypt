import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createAdminMfaChallenge, createSession } from "@/lib/auth";

const schema = z.object({ email: z.email().transform(v => v.toLowerCase()), password: z.string() });
export async function POST(request: Request) {
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Enter your email and password." }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { email: body.data.email } });
  if (!user || !(await compare(body.data.password, user.passwordHash))) return Response.json({ error: "Email or password is incorrect." }, { status: 401 });
  if (!user.emailVerifiedAt) return Response.json({ error: "Verify your email before logging in." }, { status: 403 });
  if (user.role === "ADMIN" && user.mfaEnabledAt) {
    if (!user.mfaSecret) return Response.json({ error: "Administrator MFA is not configured. Contact the system owner." }, { status: 503 });
    await createAdminMfaChallenge(user.id);
    return Response.json({ ok: true, redirect: "/admin/verify" });
  }
  await createSession(user);
  return Response.json({ ok: true, redirect: user.role === "ADMIN" ? (user.mfaEnabledAt ? "/admin" : "/admin/setup-mfa") : "/workspace" });
}
