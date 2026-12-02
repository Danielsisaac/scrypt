"use client";

import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useAppearance } from "@/components/AppearanceProvider";

export default function SettingsPanel() {
  const { appearance, setAppearance } = useAppearance();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function updatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const newPassword = String(values.get("newPassword") || "");
    const confirmPassword = String(values.get("confirmPassword") || "");
    setMessage(""); setError("");
    if (newPassword !== confirmPassword) { setError("The new passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/account/password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ currentPassword: values.get("currentPassword"), newPassword }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "Could not update your password."); return; }
      setMessage(result.notificationSent ? "Password changed. A security notice was sent to your email." : "Password changed. We could not send the email notice, so check your account email settings.");
      form.reset();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="settings-content">
    <section className="card settings-card">
      <div className="eyebrow">Appearance</div><h2>Choose your theme</h2><p>Your choice is remembered for this account in this browser.</p>
      <div className="theme-choices" role="group" aria-label="Appearance">
        <button type="button" className={`theme-choice ${appearance === "light" ? "selected" : ""}`} aria-pressed={appearance === "light"} onClick={() => setAppearance("light")}><Sun size={18}/> Day</button>
        <button type="button" className={`theme-choice ${appearance === "dark" ? "selected" : ""}`} aria-pressed={appearance === "dark"} onClick={() => setAppearance("dark")}><Moon size={18}/> Night</button>
      </div>
    </section>
    <section className="card settings-card">
      <div className="eyebrow">Account security</div><h2>Change password</h2><p>Enter your current password and choose a new one. We’ll email you a security notice after the change.</p>
      <form className="form settings-password-form" onSubmit={updatePassword}>
        <div className="field"><label htmlFor="currentPassword">Current password</label><input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required/></div>
        <div className="field"><label htmlFor="newPassword">New password</label><input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={10} maxLength={128} required/><span className="muted small">Use at least 10 characters.</span></div>
        <div className="field"><label htmlFor="confirmPassword">Confirm new password</label><input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} maxLength={128} required/></div>
        {error && <div className="message error" role="alert">{error}</div>}{message && <div className="message" role="status">{message}</div>}
        <button className="button" disabled={busy}>{busy ? "Updating…" : "Change password"}</button>
      </form>
    </section>
  </div>;
}
