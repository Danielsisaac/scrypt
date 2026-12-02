import { TOTP, Secret } from "otpauth";
import { requireAdmin, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptSecret, decryptSecret } from "@/lib/secrets";

export async function POST() {
  try {
    const user = await requireAdmin({ allowMfaSetup: true });
    if (user.mfaEnabledAt) return Response.json({ error: "MFA is already enabled." }, { status: 409 });
    const secret = new Secret({ size: 20 });
    const totp = new TOTP({ issuer: "Scrypt", label: user.email, secret, digits: 6, period: 30 });
    await prisma.user.update({ where: { id: user.id }, data: { mfaSecret: encryptSecret(secret.base32) } });
    return Response.json({ secret: secret.base32, uri: totp.toString() });
  } catch (e) { return jsonAuthError(e); }
}

export async function PUT(request: Request) {
  try {
    const user = await requireAdmin({ allowMfaSetup: true });
    const { code } = await request.json().catch(() => ({}));
    const record = await prisma.user.findUnique({ where: { id: user.id } });
    if (!record?.mfaSecret) return Response.json({ error: "Start authenticator setup first." }, { status: 400 });
    const totp = new TOTP({ secret: decryptSecret(record.mfaSecret), digits: 6, period: 30 });
    if (typeof code !== "string" || totp.validate({ token: code, window: 1 }) === null) return Response.json({ error: "Code did not match. Check your authenticator app." }, { status: 400 });
    await prisma.user.update({ where: { id: user.id }, data: { mfaEnabledAt: new Date() } });
    return Response.json({ ok: true, redirect: "/admin" });
  } catch (e) { return jsonAuthError(e); }
}
