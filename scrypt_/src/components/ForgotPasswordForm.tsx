"use client";
import { useEffect, useState } from "react";

export default function ForgotPasswordForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => setCountdown(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = new FormData(form).get("email");
    setMessage(""); setError(""); setBusy(true);
    let response: Response;
    try {
      response = await fetch("/api/auth/password/forgot", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setBusy(false);
      return;
    } finally { setBusy(false); }
    const body = await response.text();
    let result: { message?: string; error?: string } | null = null;
    try { result = JSON.parse(body); } catch { /* Non-JSON responses are reported by status below. */ }
    if (!response.ok) { setError(result?.error || `The server returned HTTP ${response.status}. Check the app logs and database migrations.`); return; }
    if (!result?.message) { setError(`The server returned an unexpected response (HTTP ${response.status}). Rebuild and restart the app.`); return; }
    setMessage(result.message);
    setSent(true);
    setCountdown(30);
  }

  return <form className="form" onSubmit={submit}>
    <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
    {error && <div className="message error" role="alert">{error}</div>}
    {message && <div className="message" role="status">{message}</div>}
    <div className="resend-row"><button className="button" disabled={busy || countdown > 0}>{busy ? "Sending…" : sent ? "Resend verification link" : "Send verification link"}</button>{countdown > 0 && <span className="resend-countdown" aria-label={`${countdown} seconds until resend`}>{countdown}s</span>}</div>
  </form>;
}
