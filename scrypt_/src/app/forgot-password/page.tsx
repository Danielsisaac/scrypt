import Link from "next/link";
import ForgotPasswordForm from "@/components/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return <main className="auth-shell"><section className="card auth-card"><div className="eyebrow">Account recovery</div><h1>Forgot password?</h1><p>Enter the email address on your account. If it’s registered, we’ll send a password reset link.</p><ForgotPasswordForm/><p className="muted" style={{marginTop:18}}><Link href="/login" style={{color:"var(--green)",fontWeight:700}}>Back to login</Link></p></section></main>;
}
