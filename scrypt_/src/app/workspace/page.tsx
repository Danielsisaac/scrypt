import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Workspace from "@/components/Workspace";
export default async function WorkspacePage() { const user = await getSession(); if (!user?.emailVerifiedAt) redirect("/login"); if (user.role === "ADMIN") redirect(user.mfaEnabledAt ? "/admin" : "/admin/setup-mfa"); return <main className="wrap app-shell"><Workspace userName={user.name}/></main>; }
