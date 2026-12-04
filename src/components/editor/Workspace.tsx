"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";

/** Full-screen workspace for deep sections (Agents, Settings). The rail stays visible; Back returns to the editor exactly as it was. */
export function Workspace({ title, subtitle, onClose, children, testid }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; testid: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <section role="dialog" aria-label={title} data-testid={testid} className="fixed inset-y-0 left-0 right-[52px] z-[72] flex flex-col bg-[#101012] text-[#f2f2f4]">
      <header className="flex h-[56px] flex-none items-center gap-3 border-b border-[#26262c] bg-[#141416] px-4 sm:px-6">
        <button type="button" onClick={onClose} data-testid="ws-back" aria-label="Back to the editor" className="flex h-[34px] items-center gap-1.5 rounded-[9px] border border-[#2e2e36] bg-[#1c1c20] px-3 text-[12.5px] font-medium text-[#e6e6ec] hover:border-[#4a4a56] hover:bg-[#25252b]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          Back to editor
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-semibold tracking-[-0.01em]">{title}</h1>
          {subtitle && <p className="hidden truncate text-[11.5px] text-[#8e8e9a] sm:block">{subtitle}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="ml-auto flex h-[34px] w-[34px] items-center justify-center rounded-[9px] text-[#9a9aa6] hover:bg-[#25252b] hover:text-white">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1120px] px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </div>
    </section>
  );
}
