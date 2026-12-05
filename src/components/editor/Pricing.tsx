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
    <div ref={ref} tabIndex={-1} role="dialog" aria-label="Pricing" data-testid="pricing" className="fixed inset-0 z-[130] flex flex-col bg-[#141415] text-[#f2f2f4] outline-none">
      <header className="flex h-14 flex-none items-center justify-between border-b border-[#2b2b30] bg-[#161618] px-5">
        <div className="flex items-center gap-2"><Logo /></div>
        <button type="button" onClick={onClose} aria-label="Close pricing" className="flex h-[28px] items-center gap-1.5 rounded-[7px] border border-[#24242b] px-2.5 text-[11.5px] text-[#c9c9d2] hover:border-[#3a3a46]"><Icon name="close" size={12} />Close</button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-16 pt-10 sm:px-5 sm:pt-12">
        <div className="mx-auto max-w-[1040px]">
          <div className="text-center">
            <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#5eead4]">Pricing</div>
            <h1 className="mt-3 text-[28px] font-semibold tracking-[-0.025em] sm:text-[34px]">Simple plans. Start free.</h1>
            <p className="mx-auto mt-3 max-w-[520px] text-[14px] leading-relaxed text-[#9a9aa6]">Compose interfaces from real product UIs, edit them visually, and export working code. Pick the plan that fits how you build.</p>
          </div>
          <div className="mt-10 grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {TIERS.map((t) => (
              <div key={t.id} className={`relative flex flex-col rounded-[14px] border p-6 ${t.hot ? "border-[#5eead4]/60 bg-[#1c2021]" : "border-[#2b2b30] bg-[#19191c]"}`}>
                {t.hot && <span className="absolute -top-2.5 left-6 rounded-full bg-[#5eead4] px-2.5 py-[2px] text-[10px] font-semibold text-[#142e2a]">Most popular</span>}
                <div className="text-[13px] font-medium text-[#c9c9d2]">{t.name}</div>
                <div className="mt-3 flex items-baseline gap-2"><span className="text-[38px] font-semibold tracking-[-0.03em]">{t.price}</span><span className="text-[12px] text-[#8e8e9a]">{t.per}</span></div>
                <p className="mt-2 min-h-[40px] text-[12.5px] leading-snug text-[#9a9aa6]">{t.blurb}</p>
                <button type="button" onClick={() => pick(t)} className={`mt-4 h-[38px] rounded-[9px] text-[13px] font-medium ${t.hot ? "bg-[#f2f2f4] text-[#18181a] hover:bg-white" : "border border-[#2a2a33] text-[#e4e4ea] hover:border-[#3a3a46]"}`}>{t.cta}</button>
                <ul className="mt-5 space-y-2.5 border-t border-[#2b2b30] pt-5">
                  {t.feats.map((f) => (
                    <li key={f} className="flex gap-2.5 text-[12.5px] leading-snug text-[#d0d0d8]"><span className="mt-[2px] flex-none text-[#5eead4]"><Icon name="check" size={13} /></span>{f}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {note && <p role="status" className="mt-4 text-center text-[12.5px] text-[#9a9aa6]">{note}</p>}
          <p className="mt-4 text-center text-[11.5px] text-[#7c7c88]">* Fair-use limits apply. Prices are shown for planning. Payments are not switched on yet.</p>

          <h2 className="mt-14 text-[18px] font-semibold tracking-[-0.01em]">Compare plans</h2>
          <div className="mt-4 overflow-x-auto rounded-[12px] border border-[#2b2b30]">
            <table className="w-full min-w-[520px] border-collapse text-left text-[12.5px]">
              <thead><tr className="bg-[#19191c] text-[#9a9aa6]"><th className="px-4 py-3 font-medium">Feature</th><th className="px-4 py-3 font-medium">Free</th><th className="px-4 py-3 font-medium text-[#5eead4]">Pro</th><th className="px-4 py-3 font-medium">Business</th></tr></thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r[0]} className="border-t border-[#2b2b30]"><td className="px-4 py-3 text-[#d0d0d8]">{r[0]}</td><td className="px-4 py-3 text-[#9a9aa6]">{r[1]}</td><td className="px-4 py-3 text-[#e4e4ea]">{r[2]}</td><td className="px-4 py-3 text-[#9a9aa6]">{r[3]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-14 text-[18px] font-semibold tracking-[-0.01em]">Questions</h2>
          <div className="mt-4 grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {FAQ.map(([q, a]) => (
              <div key={q} className="rounded-[12px] border border-[#2b2b30] bg-[#19191c] p-4"><div className="text-[13px] font-medium text-[#f2f2f4]">{q}</div><p className="mt-1.5 text-[12.5px] leading-relaxed text-[#9a9aa6]">{a}</p></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
