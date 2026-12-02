import { TOTP } from "otpauth";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clearAdminMfaChallenge, createSession, getAdminMfaChallenge } from "@/lib/auth";
import { decryptSecret } from "@/lib/secrets";

const schema = z.object({ code: z.string().regex(/^\d{6}$/) });

export async function POST(request: Request) {
  const challengeUserId = await getAdminMfaChallenge();
  if (!challengeUserId) return Response.json({ error: "Your sign-in step expired. Please sign in again." }, { status: 401 });

  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Enter the six-digit code from your authenticator app." }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: challengeUserId } });
  if (!user || user.role !== "ADMIN" || !user.emailVerifiedAt || !user.mfaEnabledAt || !user.mfaSecret) {
    await clearAdminMfaChallenge();
    return Response.json({ error: "Administrator sign-in could not be verified. Please sign in again." }, { status: 401 });
  }

  const totp = new TOTP({ secret: decryptSecret(user.mfaSecret), digits: 6, period: 30 });
  if (totp.validate({ token: body.data.code, window: 1 }) === null) return Response.json({ error: "Authenticator code is incorrect." }, { status: 401 });

  await createSession(user);
  await clearAdminMfaChallenge();
  return Response.json({ ok: true, redirect: "/admin" });
}
