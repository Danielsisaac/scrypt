"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminMfaChallenge() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const code = new FormData(event.currentTarget).get("code");
    try {
      const response = await fetch("/api/auth/admin-mfa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "Could not verify that code."); return; }
      router.replace(result.redirect || "/admin");
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="form" onSubmit={submit}>
    <div className="field"><label htmlFor="admin-code">Authenticator code</label><input id="admin-code" name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required autoFocus /></div>
    {error && <div className="message error" role="alert">{error}</div>}
    <button className="button" disabled={busy}>{busy ? "Checking…" : "Continue to creator workspace"}</button>
  </form>;
}
