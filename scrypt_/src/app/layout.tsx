import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import AuthNav from "@/components/AuthNav";
import { AppearanceProvider } from "@/components/AppearanceProvider";

export const metadata: Metadata = { title: "Scrypt | Scholar consultations", description: "Turn your topic and project evidence into a structured, cited dissertation manuscript." };
function Brand() { return <Link className="brand" href="/"><svg className="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect width="40" height="40" rx="13" fill="#E8F3EE"/><path d="M11 25.5c5.5-1.2 10.7-7.4 17.5-14 0 0-1.4 10.4-8 15.3-3.3 2.5-6.5 2.2-9.5-1.3Z" fill="#256C58"/><path d="M13 28.5c4.9-4.5 8.7-7.9 14-12" stroke="#D99C3C" strokeWidth="1.8" strokeLinecap="round"/><path d="M11 30c6-1 11 0 17 2" stroke="#256C58" strokeWidth="2" strokeLinecap="round"/></svg>Scrypt</Link>; }
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><AppearanceProvider><header className="wrap nav"><Brand/><AuthNav/></header>{children}<footer className="wrap footer"><div className="split"><span>Copyright {new Date().getFullYear()} Scrypt</span><span>Evidence first. Writing with care.</span></div></footer></AppearanceProvider></body></html>;
}
