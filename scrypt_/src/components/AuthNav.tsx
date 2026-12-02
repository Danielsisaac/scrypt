"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
export default function AuthNav() {
  const pathname = usePathname();
  const [role, setRole] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (active) setRole(d?.user?.role ?? ""); })
      .catch(() => { if (active) setRole(""); });
    return () => { active = false; };
  }, [pathname]);
  if (role === "ADMIN") return <nav className="nav-links"><Link href="/admin">Admin workspace</Link><Link className="settings-link" href="/settings" aria-label="Settings" title="Settings"><Settings size={19}/></Link><Link className="button secondary" href="/api/auth/logout" onClick={async e => { e.preventDefault(); await fetch("/api/auth/logout", { method: "POST" }); location.href = "/"; }}>Log out</Link></nav>;
  if (role === "CLIENT") return <nav className="nav-links">{pathname !== "/workspace" && <Link href="/workspace">My workspace</Link>}<Link className="settings-link" href="/settings" aria-label="Settings" title="Settings"><Settings size={19}/></Link><Link className="button secondary" href="/api/auth/logout" onClick={async e => { e.preventDefault(); await fetch("/api/auth/logout", { method: "POST" }); location.href = "/"; }}>Log out</Link></nav>;
  if (pathname !== "/") return null;
  return <nav className="nav-links"><Link href="/login">Log in</Link><Link className="button" href="/signup">Get started</Link></nav>;
}
