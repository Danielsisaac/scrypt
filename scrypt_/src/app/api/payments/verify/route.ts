import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyPaystackPayment } from "@/lib/payments";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const { reference } = await request.json();
    if (typeof reference !== "string" || reference.length > 160) return Response.json({ error: "Invalid payment reference." }, { status: 400 });
    const payment = await prisma.payment.findFirst({ where: { providerReference: reference, project: { ownerId: user.id } } });
    if (!payment) return Response.json({ error: "Payment not found." }, { status: 404 });
    const verified = await verifyPaystackPayment(reference, payment.id);
    return Response.json({ ok: verified.status === "SUCCEEDED", projectId: payment.projectId });
  } catch (e) { return jsonAuthError(e); }
}
