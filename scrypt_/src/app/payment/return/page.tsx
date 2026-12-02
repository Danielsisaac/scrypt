"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function ReturnStatus() {
  const reference = useSearchParams().get("reference");
  const router = useRouter();
  const [message, setMessage] = useState("Confirming your payment…");
  useEffect(() => {
    if (!reference) { setMessage("No payment reference was supplied."); return; }
    fetch("/api/payments/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reference }) })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "Payment could not be confirmed."); router.replace(`/projects/${data.projectId}`); })
      .catch(error => setMessage(error instanceof Error ? error.message : "Payment could not be confirmed."));
  }, [reference, router]);
  return <main className="auth-shell"><section className="card auth-card"><div className="eyebrow">Payment status</div><h1>One moment</h1><p>{message}</p></section></main>;
}
export default function PaymentReturnPage() { return <Suspense fallback={<main className="auth-shell"><div className="card">Confirming payment…</div></main>}><ReturnStatus /></Suspense>; }
