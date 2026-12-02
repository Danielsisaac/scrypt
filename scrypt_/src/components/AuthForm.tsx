"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MailCheck, X } from "lucide-react";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter(); const [error, setError] = useState(""); const [message, setMessage] = useState(""); const [confirmationEmail, setConfirmationEmail] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    setError(""); setMessage(""); setConfirmationEmail(""); setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) {
        if (mode === "signup" && response.status === 409) setMessage("An account with this email already exists. Log in or reset your password.");
        else setError(result.error || "Something went wrong. Try again.");
        return;
      }
      if (mode === "signup") { setConfirmationEmail(String(data.email || "")); form.reset(); }
      else router.push(result.redirect || "/workspace");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return <>
  <form className="form" onSubmit={submit}>
    {mode === "signup" && <div className="field"><label htmlFor="name">Full name</label><input id="name" name="name" autoComplete="name" required minLength={2} maxLength={100}/></div>}
    <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" required/></div>
    <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "login" ? 1 : 10} required/><span className="muted small">{mode === "signup" ? "Use at least 10 characters." : ""}</span></div>
    {error && <div className="message error" role="alert">{error}</div>}{message && <div className="message" role="status">{message}{mode === "signup" && <div style={{marginTop:8}}><Link href="/login">Log in</Link> · <Link href="/forgot-password">Forgot password?</Link></div>}</div>}
    <button className="button" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Log in"}</button>
    {mode === "login" && <Link href="/forgot-password" className="muted" style={{textAlign:"center"}}>Forgot password?</Link>}
  </form>
  {confirmationEmail && <div className="modal-backdrop verification-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setConfirmationEmail(""); }}><section className="modal verification-modal" role="dialog" aria-modal="true" aria-labelledby="verification-sent-title"><button type="button" className="verification-close" aria-label="Close" onClick={() => setConfirmationEmail("")}><X size={18}/></button><div className="verification-icon"><MailCheck size={27}/></div><div className="eyebrow">One more step</div><h2 id="verification-sent-title">Check your inbox</h2><p className="verification-lead">We’ve sent a verification link to</p><p className="verification-address">{confirmationEmail}</p><p>Open the email and select <strong>Verify email</strong> to confirm your address and activate your Scrypt account. The link is valid for 24 hours.</p><Link className="button" href="/login" onClick={() => setConfirmationEmail("")}>Continue to login</Link><p className="muted small verification-note">If it’s not in your inbox, check your spam or junk folder.</p></section></div>}
  </>;
}
