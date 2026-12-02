"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    setError(""); setBusy(true);
    try {
      const response = await fetch("/api/auth/password/reset", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, ...values }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "We could not change your password."); return; }
      setComplete(true);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  if (!token) return <div className="message error">This password reset link is incomplete. Request a new link from the forgot password page.</div>;
  if (complete) return <div className="form"><div className="message" role="status">Your password has been changed. You can now log in with your new password.</div><button className="button" onClick={() => router.push("/")}>Okay</button></div>;

  return <form className="form" onSubmit={submit}>
    <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /><span className="muted small">Use at least 10 characters.</span></div>
    <div className="field"><label htmlFor="confirmPassword">Confirm new password</label><input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /></div>
    {error && <div className="message error" role="alert">{error}</div>}
    <button className="button" disabled={busy}>{busy ? "Changing password…" : "Change password"}</button>
  </form>;
}
