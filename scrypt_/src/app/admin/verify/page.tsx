import { redirect } from "next/navigation";
import { getAdminMfaChallenge } from "@/lib/auth";
import AdminMfaChallenge from "@/components/AdminMfaChallenge";

export default async function AdminVerifyPage() {
  if (!await getAdminMfaChallenge()) redirect("/login");
  return <main className="auth-shell"><section className="card auth-card"><div className="eyebrow">Creator access</div><h1>Check your authenticator</h1><p>Enter the six-digit code to continue to your workspace.</p><AdminMfaChallenge/></section></main>;
}
