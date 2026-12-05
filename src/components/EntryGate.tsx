"use client";

import { useEffect, useState } from "react";
import { readProfile, saveProfile } from "@/lib/profile";
import { Entry } from "./Entry";

/**
 * The first thing a new install shows: the entry screen, once. After that the app opens straight
 * into the editor, because the person already said who they are on this machine.
 */
export function EntryGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [named, setNamed] = useState(false);

  useEffect(() => {
    setNamed(readProfile() !== null);
    setReady(true);
  }, []);

  if (!ready) return <div className="fixed inset-0 bg-[var(--bg-0)]" />;
  if (!named) return <Entry onEnter={(name) => { saveProfile(name); setNamed(true); }} />;
  return <>{children}</>;
}
