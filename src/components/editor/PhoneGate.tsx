"use client";

import { useEffect, useState } from "react";
import { Logo } from "./Logo";

/** SDEX Studio is a desktop editor. On a phone-sized screen, say so plainly and let the visitor look around anyway. */
export function usePhoneGate() {
  const [narrow, setNarrow] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const read = () => setNarrow(window.innerWidth < 900 || (window.matchMedia("(pointer: coarse)").matches && (window.screen?.width ?? 9999) < 900));
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return { blocked: false, narrow, dismiss: () => setDismissed(true) };
}

/** Static scene: one mascot sits on the logo, two sit together and talk, three play. No motion. */
const SIT = { id: "plush-beanie", x: 50, y: 4, s: 66 };
const TALK = [{ id: "plush-bunny", x: 6, y: 160, s: 66, bubble: "hi!" }, { id: "plush-cloud", x: 26, y: 170, s: 60, bubble: "hey" }];
const PLAY = [{ id: "plush-kit", x: 54, y: 170, s: 58 }, { id: "plush-sprout", x: 69, y: 180, s: 52 }, { id: "plush-drop", x: 82, y: 168, s: 60 }];

export function BrandCard({ height = 300 }: { height?: number }) {
  return (
    <div className="relative mx-auto w-full max-w-[380px] overflow-hidden rounded-[24px] border border-[#23232b] bg-[var(--bg-panel)]" style={{ boxShadow: "0 0 0 1px rgba(94,234,212,.06), 0 30px 80px rgba(99,102,241,.18)" }} data-testid="gate-card">
        <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(60% 55% at 22% 18%, rgba(94,234,212,.20), transparent 70%), radial-gradient(60% 55% at 82% 80%, rgba(139,124,255,.24), transparent 70%)" }} />
        <div aria-hidden className="absolute inset-0 opacity-[.07]" style={{ backgroundImage: "radial-gradient(var(--text-primary) 1px, transparent 1px)", backgroundSize: "18px 18px" }} />
        <div className="relative" style={{ height }} data-testid="logo-scene">
          <div className="absolute left-1/2 top-[62px] -translate-x-1/2 rounded-[18px] border border-[var(--bg-hover)] bg-[var(--bg-panel)] px-5 pb-3 pt-4" style={{ boxShadow: "0 10px 30px rgba(0,0,0,.5)" }}>
            <Logo size={44} />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/mascots/${SIT.id}.png`} alt="" draggable={false} className="forge-keep absolute -translate-x-1/2 object-contain" style={{ left: `${SIT.x}%`, top: SIT.y, width: SIT.s, height: SIT.s }} />
          {TALK.map((m, i) => (
            <div key={m.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/mascots/${m.id}.png`} alt="" draggable={false} className="forge-keep absolute object-contain" style={{ left: `${m.x}%`, top: m.y, width: m.s, height: m.s, transform: i === 1 ? "scaleX(-1)" : undefined }} />
              <span className="absolute rounded-full border border-[var(--bg-hover)] bg-[var(--bg-raised)] px-2 py-[1px] text-[length:var(--text-xs)] text-[color:var(--fg-2)]" style={{ left: `${m.x + (i === 0 ? 4 : 6)}%`, top: m.y - 18 }}>{m.bubble}</span>
            </div>
          ))}
          {PLAY.map((m) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={m.id} src={`/mascots/${m.id}.png`} alt="" draggable={false} className="forge-keep absolute object-contain" style={{ left: `${m.x}%`, top: m.y, width: m.s, height: m.s }} />
          ))}
          <span aria-hidden className="absolute h-[12px] w-[12px] rounded-full" style={{ left: "66%", top: 226, background: "linear-gradient(135deg,var(--accent),#8b7cff)" }} />
          <span aria-hidden className="absolute text-[length:var(--text-sm)] text-[var(--accent)]" style={{ left: "58%", top: 160 }}>✦</span>
          <span aria-hidden className="absolute text-[length:var(--text-sm)] text-[#a99bff]" style={{ left: "88%", top: 150 }}>✦</span>
          <span aria-hidden className="absolute text-[length:var(--text-sm)] text-[var(--accent)]" style={{ left: "12%", top: 40 }}>✦</span>
        </div>
      </div>
  );
}

export function PhoneGate({ onPricing, onContinue }: { onPricing: () => void; onContinue: () => void }) {
  return (
    <div role="dialog" aria-label="Best on a computer" data-testid="phone-gate" className="fixed inset-0 z-[120] flex flex-col overflow-y-auto bg-[var(--bg-0)] px-5 pb-8 pt-6 text-[color:var(--fg-1)]">
      <BrandCard />
      <div className="mx-auto mt-7 flex w-full max-w-[380px] flex-1 flex-col text-center">
        <p className="mx-auto max-w-[320px] text-[length:var(--text-sm)] leading-relaxed text-[color:var(--fg-3)]">Build web interfaces visually, drop in 3D characters, and export real React code. Best on a computer.</p>
        <div className="mt-auto flex w-full flex-col gap-2.5 pt-7">
          <button type="button" onClick={onContinue} className="h-[48px] rounded-[var(--radius-lg)] text-[length:var(--text-xl)] font-semibold text-[#142228]" style={{ background: "linear-gradient(135deg,var(--accent),#8b7cff)" }}>Continue anyway</button>
        </div>
      </div>
    </div>
  );
}
