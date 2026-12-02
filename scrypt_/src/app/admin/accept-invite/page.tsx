"use client";
import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
export default function AcceptInvitePage() { return <Suspense fallback={<main className="auth-shell"><div className="card">Loading invitation…</div></main>}><InviteForm /></Suspense>; }
function InviteForm() {
  const token = useSearchParams().get("token") || ""; const router = useRouter(); const [error,setError]=useState("");const[message,setMessage]=useState("");const[busy,setBusy]=useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); const body=Object.fromEntries(new FormData(e.currentTarget).entries()); const r=await fetch("/api/admin/invites/accept",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...body,token})});const d=await r.json();setBusy(false);if(!r.ok){setError(d.error);return;}setMessage(d.message);setTimeout(()=>router.push("/login"),1300); }
  return <main className="auth-shell"><section className="card auth-card"><div className="eyebrow">Private invitation</div><h1>Join the admin team</h1><p>This invitation creates an administrator account. MFA enrollment is required at first login.</p><form className="form" onSubmit={submit}><div className="field"><label>Name</label><input name="name" required minLength={2}/></div><div className="field"><label>Password</label><input name="password" type="password" required minLength={12}/></div>{error&&<div className="message error">{error}</div>}{message&&<div className="message">{message}</div>}<button className="button" disabled={busy||!token}>Accept invite</button></form></section></main>;
}
