import Link from "next/link";
import AuthForm from "@/components/AuthForm";
export default function SignupPage() { return <main className="auth-shell"><section className="card auth-card"><div className="eyebrow">Start your research workspace</div><h1>Let’s get you started.</h1><p>Create an account with your name and email. We’ll send a link to verify the address before you can log in.</p><AuthForm mode="signup"/><p className="muted" style={{marginTop:18}}>Already have an account? <Link href="/login" style={{color:"var(--green)",fontWeight:700}}>Welcome back</Link></p></section></main>; }
