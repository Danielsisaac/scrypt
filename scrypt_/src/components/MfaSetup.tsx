"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MfaSetup() {
  const [secret, setSecret] = useState(""); const [uri, setUri] = useState(""); const [code, setCode] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const router = useRouter();
  async function begin() { setBusy(true); const r = await fetch("/api/auth/mfa/setup", { method: "POST" }); const d = await r.json(); setBusy(false); if (!r.ok) { setError(d.error); return; } setSecret(d.secret); setUri(d.uri); }
  async function confirm() { setBusy(true); const r = await fetch("/api/auth/mfa/setup", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) }); const d = await r.json(); setBusy(false); if (!r.ok) { setError(d.error); return; } router.push("/admin"); }
  return <div className="form">{error && <div className="message error">{error}</div>}{!secret ? <><p>Secure this administrator account with an authenticator app. The setup key is shown once; add it to your authenticator app before continuing.</p><button className="button" onClick={begin} disabled={busy}>Create authenticator key</button></> : <><div className="field"><label>Authenticator setup key</label><div className="card mono" style={{padding:14}}>{secret}</div><span className="muted small">You can also paste this URI into an authenticator app: {uri}</span></div><div className="field"><label htmlFor="code">Six-digit code</label><input id="code" inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value)}/></div><button className="button" onClick={confirm} disabled={busy || code.length !== 6}>Confirm MFA</button></>}</div>;
}
