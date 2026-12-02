import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AdminDashboard from "@/components/AdminDashboard";
export default async function AdminPage() { const user = await getSession(); if (!user?.emailVerifiedAt || user.role !== "ADMIN") redirect("/login"); if (!user.mfaEnabledAt) redirect("/admin/setup-mfa"); return <main className="wrap app-shell"><AdminDashboard name={user.name}/></main>; }
