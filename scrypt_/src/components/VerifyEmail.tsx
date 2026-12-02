"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function VerifyEmail({ token }: { token: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
  const [error, setError] = useState("");
  const verificationStarted = useRef(false);

  useEffect(() => {
    if (verificationStarted.current) return;
    verificationStarted.current = true;
    let active = true;
    let redirectTimer: ReturnType<typeof setTimeout> | undefined;
    async function verify() {
      try {
        const response = await fetch("/api/auth/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
        const result = await response.json();
        if (!active) return;
        if (!response.ok) {
          setError(result.error || "This link could not be verified.");
          setStatus("error");
          return;
        }
        setStatus("success");
        redirectTimer = setTimeout(() => router.replace("/login"), 5000);
      } catch {
        if (!active) return;
        setError("We couldn’t reach Scrypt to verify your email. Please try opening the link again.");
        setStatus("error");
      }
    }
    void verify();
    return () => { active = false; if (redirectTimer) clearTimeout(redirectTimer); };
  }, [router, token]);

  if (status === "verifying") return <div className="verification-result" role="status"><div className="verification-spinner"/><h2>Verifying your email</h2><p>Please wait while we confirm your address.</p></div>;
  if (status === "success") return <div className="verification-result" role="status"><div className="verification-icon success-icon">✓</div><div className="eyebrow">Email confirmed</div><h2>Email verification complete</h2><p>Your email address has been verified and your account is ready. Please log in to continue.</p><Link className="verification-login-link" href="/login">Back to login</Link><p className="verification-note">You’ll be redirected to login automatically in a few seconds.</p></div>;
  return <div className="verification-result" role="alert"><div className="eyebrow">Verification unsuccessful</div><h2>We couldn’t verify this email</h2><p className="message error">{error}</p><p>The link may have expired or already been used. You can return to the sign-in page and request help if needed.</p><Link className="button" href="/login">Back to login</Link></div>;
}
