import { randomUUID } from "node:crypto";
import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(); const { id } = await params;
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id, deletedAt: null }, include: { package: true } });
    if (!project) return Response.json({ error: "Project not found." }, { status: 404 });
    if (project.status !== "LOCKED" || !project.package) return Response.json({ error: "This project cannot be paid yet. Check that an administrator has configured its package." }, { status: 409 });
    const body = await request.json().catch(() => ({}));
    const currency = body.currency === "USD" ? "USD" : body.currency === "NGN" ? "NGN" : project.currency;
    const amount = currency === "USD" ? project.package.priceUsdMinor : project.package.priceNgnMinor;
    if (!amount || amount <= 0) return Response.json({ error: `The ${currency} package price has not been configured.` }, { status: 409 });
    if (!process.env.PAYSTACK_SECRET_KEY) return Response.json({ error: "Paystack is not configured. Add test credentials to .env.local." }, { status: 503 });
    const reference = `scrypt_${randomUUID().replaceAll("-", "")}`;
    const payment = await prisma.payment.create({ data: { projectId: project.id, providerReference: reference, amountMinor: amount, currency, status: "PENDING" } });
    const response = await fetch("https://api.paystack.co/transaction/initialize", { method: "POST", headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ email: user.email, amount, currency, reference, callback_url: `${process.env.APP_URL || new URL(request.url).origin}/payment/return?reference=${encodeURIComponent(reference)}`, metadata: { projectId: project.id, paymentId: payment.id, userId: user.id } }) });
    const result = await response.json();
    if (!response.ok || !result.status) { await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", rawEvent: result } }); return Response.json({ error: result.message || "Could not start checkout." }, { status: 502 }); }
    await prisma.payment.update({ where: { id: payment.id }, data: { checkoutUrl: result.data.authorization_url } });
    await audit("PAYSTACK_CHECKOUT_STARTED", { actorId: user.id, projectId: project.id, details: { currency, amount } });
    return Response.json({ checkoutUrl: result.data.authorization_url });
  } catch (e) { return jsonAuthError(e); }
}
