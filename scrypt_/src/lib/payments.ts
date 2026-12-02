import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { generationQueue } from "@/lib/queue";
import { audit } from "@/lib/audit";

export function validPaystackSignature(rawBody: string, signature: string | null) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || !signature) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  const left = Buffer.from(expected); const right = Buffer.from(signature);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function verifyPaystackPayment(reference: string, paymentId: string) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error("Paystack is not configured.");
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` }, cache: "no-store" });
  if (!response.ok) throw new Error(`Paystack verification failed (${response.status}).`);
  const result = await response.json();
  const data = result.data;
  if (!result.status || data.status !== "success") throw new Error("Payment is not successful.");
  return prisma.$transaction(async tx => {
    const payment = await tx.payment.findUnique({ where: { providerReference: reference }, include: { project: { include: { package: true } } } });
    if (!payment || payment.id !== paymentId) throw new Error("Payment reference does not match project.");
    if (payment.status === "SUCCEEDED") return payment;
    if (data.amount !== payment.amountMinor || data.currency !== payment.currency) throw new Error("Payment amount or currency does not match the package.");
    const updated = await tx.payment.update({ where: { id: payment.id }, data: { status: "SUCCEEDED", providerTransactionId: String(data.id), rawEvent: data } });
    await tx.project.update({ where: { id: payment.projectId }, data: { status: "OUTLINE_PENDING", paidAt: new Date() } });
    await tx.generationJob.upsert({ where: { idempotencyKey: `outline:${payment.projectId}` }, create: { projectId: payment.projectId, idempotencyKey: `outline:${payment.projectId}`, kind: "OUTLINE", stage: "OUTLINE", status: "QUEUED" }, update: {} });
    await audit("PAYMENT_CONFIRMED_OUTLINE_QUEUED", { projectId: payment.projectId, details: { reference, provider: "PAYSTACK" } });
    return updated;
  }).then(async payment => {
    if (payment.status === "SUCCEEDED") await generationQueue.add("outline", { projectId: payment.projectId }, { jobId: `outline-${payment.projectId}`, attempts: 6, backoff: { type: "exponential", delay: 5000 }, removeOnComplete: 100 });
    return payment;
  });
}
