"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";

/** Full-screen workspace for deep sections (Agents, Settings). The rail stays visible; Back returns to the editor exactly as it was. */
export function Workspace({ title, subtitle, onClose, children, testid, hidden = false }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; testid: string; hidden?: boolean }) {
  useEffect(() => {
    if (hidden) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [hidden, onClose]);
  return (
    <section hidden={hidden} role="dialog" aria-label={title} data-testid={testid} className={hidden ? "hidden" : "fixed inset-y-0 left-[var(--rail-w)] right-0 z-[72] flex flex-col bg-[var(--bg-0)] text-[color:var(--fg-1)]"}>
      <header className="flex h-[56px] flex-none items-center gap-3 border-b border-[color:var(--bg-4)] bg-[var(--bg-canvas)] px-4 sm:px-6">
        <button type="button" onClick={onClose} data-testid="ws-back" aria-label="Back to the editor" className="flex h-[34px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-3 text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)] hover:border-[color:var(--line-3)] hover:bg-[var(--bg-raised)]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          Back to editor
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[length:var(--text-xl)] font-semibold tracking-[-0.01em]">{title}</h1>
          {subtitle && <p className="hidden truncate text-[length:var(--text-sm)] text-[color:var(--fg-3)] sm:block">{subtitle}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="ml-auto flex h-[34px] w-[34px] items-center justify-center rounded-[var(--radius-md)] text-[color:var(--fg-3)] hover:bg-[var(--bg-raised)] hover:text-white">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1120px] px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </div>
    </section>
  );
}
