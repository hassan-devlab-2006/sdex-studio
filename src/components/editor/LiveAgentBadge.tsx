"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type AgentActivity = { nodeId: string; action: string } | null;
export const ACTIVITY_EVENT = "forge:agent-activity";
export const STATUS_EVENT = "forge:agent-status";
export type AgentStatus = { connected: boolean; live: boolean };

/** Tiny pixel pet that stands for one agent connection. Pure SVG, so it costs nothing next to many badges. */
export function PetIcon({ state = "work", color = "#6ec1ff" }: { state?: "work" | "idle"; color?: string }) {
  const eye = state === "work" ? <><rect x="4" y="6" width="1.6" height="2" fill="var(--text-secondary)" /><rect x="8.4" y="6" width="1.6" height="2" fill="var(--text-secondary)" /></> : <><rect x="3.8" y="7" width="2.2" height="0.7" fill="var(--text-secondary)" /><rect x="8" y="7" width="2.2" height="0.7" fill="var(--text-secondary)" /></>;
  return (
    <svg width="16" height="16" viewBox="0 0 14 14" aria-hidden style={{ overflow: "visible", animation: state === "work" ? "forgePetHop .7s ease-in-out infinite" : "forgePetBob 2.4s ease-in-out infinite" }} shapeRendering="crispEdges">
      <rect x="6.6" y="0.4" width="0.8" height="2" fill="var(--fg-3)" /><rect x="6" y="0" width="2" height="1.2" fill={state === "work" ? "var(--success)" : "var(--fg-3)"} />
      <rect x="2" y="2.4" width="10" height="8" rx="1" fill={color} /><rect x="3" y="4" width="8" height="5" fill="#202229" />{eye}
      <rect x="5.4" y="8.2" width="3.2" height="0.7" fill={state === "work" ? "var(--text-primary)" : "#6b6b78"} />
      <rect x="4" y="10.6" width="2" height="2.6" fill={color} /><rect x="8" y="10.6" width="2" height="2.6" fill={color} />
    </svg>
  );
}

/** Pulsing green "Live Agent" badge pinned to the element an API or MCP write just touched. Follows it as it moves; gone when the agent goes idle. */
export function LiveAgentBadge() {
  const [act, setAct] = useState<AgentActivity>(null);
  const [pos, setPos] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const raf = useRef(0);
  useEffect(() => {
    const on = (e: Event) => setAct((e as CustomEvent<AgentActivity>).detail);
    window.addEventListener(ACTIVITY_EVENT, on);
    return () => window.removeEventListener(ACTIVITY_EVENT, on);
  }, []);
  useEffect(() => {
    if (!act) { setPos(null); return; }
    const tick = () => {
      const el = document.querySelector(`[data-forge-id="${CSS.escape(act.nodeId)}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        setPos((p) => (p && Math.abs(p.x - r.left) < 0.5 && Math.abs(p.y - r.top) < 0.5 && Math.abs(p.w - r.width) < 0.5 && Math.abs(p.h - r.height) < 0.5 ? p : { x: r.left, y: r.top, w: r.width, h: r.height }));
        if (!el.hasAttribute("data-agent-seen")) el.scrollIntoView({ block: "nearest", inline: "nearest" });
      } else setPos(null);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [act]);
  if (!act || !pos || typeof document === "undefined") return null;
  const verb = act.action === "add" ? "adding" : act.action === "remove" ? "removing" : act.action === "replace" ? "rebuilding page" : "editing";
  const above = pos.y > 34;
  return createPortal(
    <div aria-live="polite" style={{ position: "fixed", left: 0, top: 0, width: 0, height: 0, zIndex: 80, pointerEvents: "none" }} data-testid="live-agent">
      <div style={{ position: "fixed", left: pos.x - 2, top: pos.y - 2, width: pos.w + 4, height: pos.h + 4, borderRadius: 6, border: "1.5px solid var(--success)", boxShadow: "0 0 0 3px rgba(34,197,94,.18), 0 0 18px rgba(34,197,94,.35)", animation: "forgeLiveRing 1.4s ease-in-out infinite" }} />
      <div style={{ position: "fixed", left: Math.max(6, pos.x - 2), top: above ? pos.y - 28 : pos.y + pos.h + 6, display: "flex", alignItems: "center", gap: 6, height: 22, padding: "0 9px 0 7px", borderRadius: 11, background: "#052e16", border: "1px solid var(--success)", color: "var(--success)", font: "600 10.5px/1 system-ui, sans-serif", letterSpacing: ".02em", whiteSpace: "nowrap", boxShadow: "0 4px 14px rgba(0,0,0,.5)" }}>
        <PetIcon state="work" />
        Live Agent
        <span style={{ color: "#6ee7a1", fontWeight: 500 }}>· {verb}</span>
      </div>
    </div>,
    document.body,
  );
}
