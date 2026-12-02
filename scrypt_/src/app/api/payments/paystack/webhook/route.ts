import { validPaystackSignature, verifyPaystackPayment } from "@/lib/payments";

export async function POST(request: Request) {
  const raw = await request.text();
  if (!validPaystackSignature(raw, request.headers.get("x-paystack-signature"))) return Response.json({ error: "Invalid signature." }, { status: 401 });
  try {
    const event = JSON.parse(raw);
    if (event.event === "charge.success" && event.data?.reference) {
      const payment = await (await import("@/lib/prisma")).prisma.payment.findUnique({ where: { providerReference: event.data.reference } });
      if (payment) await verifyPaystackPayment(event.data.reference, payment.id);
    }
    return Response.json({ received: true });
  } catch (e) { console.error("Paystack webhook processing failed", e); return Response.json({ error: "Webhook verification failed." }, { status: 500 }); }
}
