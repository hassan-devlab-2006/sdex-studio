"use client";

import { useEffect, useState } from "react";
import { readProfile, saveProfile } from "@/lib/profile";
import { Entry } from "./Entry";
import { AppFrame } from "./shell/AppFrame";

/**
 * Every launch shows the window frame. A new install also shows the name dialog over it, once; the
 * editor mounts after that, so its first-run notice does not stack on the dialog.
 */
export function EntryGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    setName(readProfile()?.name ?? null);
    setReady(true);
  }, []);

  if (!ready) return <div className="fixed inset-0 bg-[var(--bg-0)]" />;
  return (
    <AppFrame name={name ?? undefined}>
      {name ? children : <Entry onEnter={(n) => { setName(saveProfile(n).name); }} />}
    </AppFrame>
  );
}
