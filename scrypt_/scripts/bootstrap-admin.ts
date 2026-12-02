import { createHash, randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { hash } from "bcryptjs";
import { prisma } from "../src/lib/prisma";

const ask = async (prompt: string) => { const rl = createInterface({ input: process.stdin, output: process.stdout }); const answer = await new Promise<string>(resolve => rl.question(prompt, resolve)); rl.close(); return answer.trim(); };
async function hidden(prompt: string) {
  if (!process.stdin.isTTY) return ask(prompt);
  process.stdout.write(prompt); process.stdin.setRawMode(true); process.stdin.resume(); let value = "";
  return new Promise<string>(resolve => { const onData = (buf: Buffer) => { const key = buf.toString(); if (key === "\r" || key === "\n") { process.stdin.off("data", onData); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write("\n"); resolve(value); } else if (key === "\u0003") process.exit(1); else if (key === "\u007f") value = value.slice(0, -1); else value += key; }; process.stdin.on("data", onData); });
}
async function main() {
  const expected = process.env.ADMIN_BOOTSTRAP_TOKEN;
  if (!expected || expected.length < 24) throw new Error("Set ADMIN_BOOTSTRAP_TOKEN to a random value of at least 24 characters before bootstrapping.");
  const supplied = await hidden("One-time bootstrap token: ");
  if (supplied !== expected) throw new Error("Bootstrap token did not match.");
  if (await prisma.user.count({ where: { role: "ADMIN" } })) throw new Error("An admin already exists. Use an admin invite to add another.");
  const name = await ask("Owner name: "); const email = (await ask("Verified owner email: ")).toLowerCase(); const password = await hidden("Password (min 12 characters): ");
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 12) throw new Error("Provide a name, valid email, and password of at least 12 characters.");
  if (await prisma.user.findUnique({ where: { email } })) throw new Error("That email already belongs to a client account. Use a different owner email.");
  const user = await prisma.user.create({ data: { name, email, passwordHash: await hash(password, 12), role: "ADMIN", emailVerifiedAt: new Date() } });
  const rotate = randomBytes(32).toString("base64url");
  console.log(`Owner admin created (${user.email}). First login will require MFA enrollment. Rotate or remove ADMIN_BOOTSTRAP_TOKEN now.`);
  console.log(`One-time local bootstrap receipt: ${createHash("sha256").update(rotate).digest("hex").slice(0, 12)} (not a login credential)`);
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
