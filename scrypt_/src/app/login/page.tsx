import Link from "next/link";
import AuthForm from "@/components/AuthForm";
export default function LoginPage() { return <main className="auth-shell"><section className="card auth-card"><div className="eyebrow">Scrypt workspace</div><h1>Welcome back!</h1><p>Log in to return to your folders and projects.</p><AuthForm mode="login"/><p className="muted" style={{marginTop:18}}>New to Scrypt? <Link href="/signup" style={{color:"var(--green)",fontWeight:700}}>Create an account</Link></p></section></main>; }
