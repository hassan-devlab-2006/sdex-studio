"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

type Tier = {
  id: string;
  name: string;
  price: string;
  per: string;
  blurb: string;
  cta: string;
  feats: string[];
  hot?: boolean;
};

const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    per: "forever",
    blurb: "Try everything on one project. No card, no time limit.",
    cta: "Start building",
    feats: ["1 project", "All 60 templates, mascots, icons and UI elements", "Two-preview drag and drop: swap, copy, move", "Visual text and style editing", "Light and dark theme", "Browser-saved work"],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$8",
    per: "per month",
    blurb: "Every feature, for people who ship real interfaces.",
    cta: "Get Pro",
    hot: true,
    feats: ["Everything in Free", "Unlimited projects, fair-use limits", "Export clean React, TypeScript and Tailwind", "REST API and MCP access with per-project keys", "Version history and restore", "Priority support"],
  },
  {
    id: "business",
    name: "Business",
    price: "Custom",
    per: "priced to your team",
    blurb: "For teams that need private designs and tighter control.",
    cta: "Talk to us",
    feats: ["Everything in Pro", "Private design libraries for your team", "Special permissions and roles", "Shared projects and review", "Onboarding and a named contact", "Invoice billing"],
  },
];

const ROWS: [string, string, string, string][] = [
  ["Projects", "1", "Unlimited*", "Unlimited*"],
  ["Templates, mascots, icons, UI elements", "All", "All", "All + your own"],
  ["Drag and drop between previews", "Yes", "Yes", "Yes"],
  ["Code export (React, TypeScript, Tailwind)", "Preview", "Full", "Full"],
  ["REST API and MCP", "Read-only access", "Full", "Full"],
  ["Version history", "Last saves", "Full", "Full"],
  ["Private designs", "No", "No", "Yes"],
  ["Roles and permissions", "No", "No", "Yes"],
  ["Support", "Community", "Priority", "Named contact"],
];

const FAQ: [string, string][] = [
  ["Is the Free plan really free?", "Yes. One project with every part of the editor, and no card needed."],
  ["Can I take my code with me?", "Yes. Export gives you a normal Next.js project. It runs on its own, with no link back to SDEX Studio."],
  ["When can I pay?", "Payments are not switched on yet. This page shows where pricing is heading. Everything in the platform is open to use today."],
];

export function PricingScreen({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const pick = (t: Tier) => {
    if (t.id === "business") setNote("Custom plans are arranged directly. Contact details will be added at launch.");
    else onClose();
  };
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-label="Pricing" data-testid="pricing" className="fixed inset-y-0 left-[var(--rail-w)] right-[52px] z-[130] flex flex-col bg-[var(--bg-0)] text-[color:var(--fg-1)] outline-none">
      <header className="flex h-14 flex-none items-center justify-between border-b border-[color:var(--line-1)] bg-[var(--bg-1)] px-5">
        <div className="flex items-center gap-2"><Logo /></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} data-testid="ws-back" aria-label="Back to the editor" className="flex h-[34px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-3 text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)] hover:border-[color:var(--line-3)] hover:bg-[var(--bg-raised)]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            Back to editor
          </button>
          <button type="button" onClick={onClose} aria-label="Close pricing" className="flex h-[28px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]"><Icon name="close" size={14} />Close</button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-16 pt-10 sm:px-5 sm:pt-12">
        <div className="mx-auto max-w-[1040px]">
          <div className="text-center">
            <div className="text-[length:var(--text-sm)] font-medium tracking-[0.02em] text-[color:var(--text-muted)]">Pricing</div>
            <h1 className="mt-3 text-[28px] font-semibold tracking-[-0.025em] sm:text-[34px]">Simple plans. Start free.</h1>
            <p className="mx-auto mt-3 max-w-[520px] text-[length:var(--text-xl)] leading-relaxed text-[color:var(--fg-3)]">Compose interfaces from real product UIs, edit them visually, and export working code. Pick the plan that fits how you build.</p>
          </div>
          <div className="mt-10 grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {TIERS.map((t) => (
              <div key={t.id} className={`relative flex flex-col rounded-[var(--radius-lg)] border p-6 ${t.hot ? "border-[color:var(--text-secondary)] bg-[var(--bg-raised)]" : "border-[color:var(--line-1)] bg-[var(--bg-2)]"}`}>
                {t.hot && <span className="absolute -top-2.5 left-6 rounded-full bg-[var(--text-primary)] px-2.5 py-[2px] text-[length:var(--text-xs)] font-semibold text-[var(--bg-canvas)]">Most popular</span>}
                <div className="text-[length:var(--text-md)] font-medium text-[color:var(--fg-2)]">{t.name}</div>
                <div className="mt-3 flex items-baseline gap-2"><span className="text-[38px] font-semibold tracking-[-0.03em]">{t.price}</span><span className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{t.per}</span></div>
                <p className="mt-2 min-h-[40px] text-[length:var(--text-md)] leading-snug text-[color:var(--fg-3)]">{t.blurb}</p>
                <button type="button" onClick={() => pick(t)} className={`mt-4 h-[38px] rounded-[var(--radius-md)] text-[length:var(--text-md)] font-medium ${t.hot ? "bg-[var(--fg-1)] text-[color:var(--bg-0)] hover:bg-white" : "border border-[var(--border)] text-[var(--text-primary)] hover:border-[color:var(--line-2)]"}`}>{t.cta}</button>
                <ul className="mt-5 space-y-2.5 border-t border-[color:var(--line-1)] pt-5">
                  {t.feats.map((f) => (
                    <li key={f} className="flex gap-2.5 text-[length:var(--text-md)] leading-snug text-[var(--text-primary)]"><span className="mt-[2px] flex-none text-[color:var(--text-secondary)]"><Icon name="check" size={14} /></span>{f}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {note && <p role="status" className="mt-4 text-center text-[length:var(--text-md)] text-[color:var(--fg-3)]">{note}</p>}
          <p className="mt-4 text-center text-[length:var(--text-sm)] text-[var(--text-secondary)]">* Fair-use limits apply. Prices are shown for planning. Payments are not switched on yet.</p>

          <h2 className="mt-14 text-[length:var(--text-2xl)] font-semibold tracking-[-0.01em]">Compare plans</h2>
          <div className="mt-4 overflow-x-auto rounded-[var(--radius-lg)] border border-[color:var(--line-1)]">
            <table className="w-full min-w-[520px] border-collapse text-left text-[length:var(--text-md)]">
              <thead><tr className="bg-[var(--bg-2)] text-[color:var(--fg-3)]"><th className="px-4 py-3 font-medium">Feature</th><th className="px-4 py-3 font-medium">Free</th><th className="px-4 py-3 font-medium text-[color:var(--accent)]">Pro</th><th className="px-4 py-3 font-medium">Business</th></tr></thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r[0]} className="border-t border-[color:var(--line-1)]"><td className="px-4 py-3 text-[var(--text-primary)]">{r[0]}</td><td className="px-4 py-3 text-[color:var(--fg-3)]">{r[1]}</td><td className="px-4 py-3 text-[var(--text-primary)]">{r[2]}</td><td className="px-4 py-3 text-[color:var(--fg-3)]">{r[3]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-14 text-[length:var(--text-2xl)] font-semibold tracking-[-0.01em]">Questions</h2>
          <div className="mt-4 grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {FAQ.map(([q, a]) => (
              <div key={q} className="rounded-[var(--radius-lg)] bg-[var(--bg-raised)] p-4"><div className="text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{q}</div><p className="mt-1.5 text-[length:var(--text-md)] leading-relaxed text-[color:var(--fg-3)]">{a}</p></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
