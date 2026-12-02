import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import MfaSetup from "@/components/MfaSetup";
export default async function AdminMfaPage() { const user = await getSession(); if (!user || user.role !== "ADMIN") redirect("/login"); if (user.mfaEnabledAt) redirect("/admin"); return <main className="auth-shell"><section className="card auth-card"><div className="eyebrow">Secure admin account</div><h1>Set up MFA</h1><MfaSetup/></section></main>; }
