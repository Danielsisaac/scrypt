import Link from "next/link";
import ResetPasswordForm from "@/components/ResetPasswordForm";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <main className="auth-shell"><section className="card auth-card"><div className="eyebrow">Account recovery</div><h1>Choose a new password</h1><p>Enter your new password twice to confirm it.</p><ResetPasswordForm token={token || ""}/><p className="muted" style={{marginTop:18}}><Link href="/login" style={{color:"var(--green)",fontWeight:700}}>Back to login</Link></p></section></main>;
}
