import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import NewProject from "@/components/NewProject";
export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ folder?: string }> }) { const user = await getSession(); if (!user?.emailVerifiedAt) redirect("/login"); if (user.role === "ADMIN") redirect(user.mfaEnabledAt ? "/admin" : "/admin/setup-mfa"); const { folder } = await searchParams; return <main className="wrap app-shell"><NewProject initialFolder={folder || ""}/></main>; }
