import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import { UserRole } from "@prisma/client";

const secret = new TextEncoder().encode(process.env.AUTH_SECRET || "development-secret-change-me-32chars");
function assertProductionSecret() { if (process.env.NODE_ENV === "production" && (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32)) throw new Error("AUTH_SECRET must contain at least 32 characters in production."); }
const cookieName = "scrypt_session";
const adminMfaCookieName = "scrypt_admin_mfa";

export async function createSession(user: { id: string; role: UserRole }) {
  assertProductionSecret();
  const token = await new SignJWT({ role: user.role }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime("4h").sign(secret);
  (await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 4 });
}

export async function clearSession() {
  (await cookies()).delete(cookieName);
}

export async function createAdminMfaChallenge(userId: string) {
  assertProductionSecret();
  const token = await new SignJWT({ purpose: "admin_mfa" }).setProtectedHeader({ alg: "HS256" }).setSubject(userId).setIssuedAt().setExpirationTime("5m").sign(secret);
  (await cookies()).set(adminMfaCookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 5 * 60 });
}

export async function getAdminMfaChallenge() {
  const token = (await cookies()).get(adminMfaCookieName)?.value;
  if (!token) return null;
  assertProductionSecret();
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload.purpose === "admin_mfa" && payload.sub ? payload.sub : null;
  } catch { return null; }
}

export async function clearAdminMfaChallenge() {
  (await cookies()).delete(adminMfaCookieName);
}

export async function getSession() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  assertProductionSecret();
  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.sub) return null;
    return await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, name: true, email: true, role: true, emailVerifiedAt: true, mfaEnabledAt: true } });
  } catch { return null; }
}

export async function requireUser() {
  const user = await getSession();
  if (!user || !user.emailVerifiedAt) throw new Error("UNAUTHORIZED");
  return user;
}

export async function requireAdmin(options: { allowMfaSetup?: boolean } = {}) {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new Error("FORBIDDEN");
  if (!user.mfaEnabledAt && !options.allowMfaSetup) throw new Error("MFA_REQUIRED");
  return user;
}

export function jsonAuthError(error: unknown) {
  const message = error instanceof Error ? error.message : "UNAUTHORIZED";
  const status = message === "FORBIDDEN" ? 403 : message === "MFA_REQUIRED" ? 428 : 401;
  return Response.json({ error: message }, { status });
}
