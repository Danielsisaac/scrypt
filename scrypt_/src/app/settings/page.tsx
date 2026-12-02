import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import SettingsPanel from "@/components/SettingsPanel";

export default async function SettingsPage() {
  const user = await getSession();
  if (!user?.emailVerifiedAt) redirect("/login");
  return <main className="wrap app-shell settings-page"><div className="app-title"><div><div className="eyebrow">Your account</div><h1>Settings</h1><p>Manage appearance and account security.</p></div></div><SettingsPanel/></main>;
}
