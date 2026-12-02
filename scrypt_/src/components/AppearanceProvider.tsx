"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";

type Appearance = "light" | "dark";
type AppearanceContextValue = { appearance: Appearance; setAppearance: (value: Appearance) => void };
const AppearanceContext = createContext<AppearanceContextValue>({ appearance: "light", setAppearance: () => {} });

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [appearance, setAppearanceState] = useState<Appearance>("light");
  const [accountId, setAccountId] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me").then(response => response.ok ? response.json() : null).then(data => {
      if (!active) return;
      const id = data?.user?.id || "";
      setAccountId(id);
      const saved = id ? window.localStorage.getItem(`scrypt-appearance:${id}`) : null;
      setAppearanceState(saved === "dark" ? "dark" : "light");
    }).catch(() => {
      if (active) { setAccountId(""); setAppearanceState("light"); }
    });
    return () => { active = false; };
  }, [pathname]);

  useEffect(() => {
    document.documentElement.dataset.theme = appearance;
  }, [appearance]);

  const value = useMemo<AppearanceContextValue>(() => ({
    appearance,
    setAppearance(next) {
      setAppearanceState(next);
      if (accountId) window.localStorage.setItem(`scrypt-appearance:${accountId}`, next);
    },
  }), [appearance, accountId]);

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() { return useContext(AppearanceContext); }
