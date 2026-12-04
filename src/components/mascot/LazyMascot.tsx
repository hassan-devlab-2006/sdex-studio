"use client";
/**
 * Loads the 3D mascot (three.js, ~3.9 MB) only when a mascot is actually on
 * screen. next/dynamic preloads its chunk with the page, which made every
 * first load carry three.js; a plain import() in an effect does not.
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react";

type P = Record<string, string | undefined>;
type MascotModule = ComponentType<{ props: P }>;
let cached: MascotModule | null = null;

export function LazyMascot({ props, fallback }: { props: P; fallback?: ReactNode }) {
  const [M, setM] = useState<MascotModule | null>(cached);
  useEffect(() => {
    if (M) return;
    let on = true;
    import("./Mascot3D").then((m) => {
      cached = m.default;
      if (on) setM(() => m.default);
    });
    return () => { on = false; };
  }, [M]);
  if (!M) return <>{fallback ?? <div style={{ width: "100%", height: "100%" }} />}</>;
  return <M props={props} />;
}
