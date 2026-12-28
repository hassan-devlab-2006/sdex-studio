"use client";

import type { AgentActionTier, GhostCursorState } from "@/lib/agent/ghostCursorState";

export interface AgentGhostCursorProps {
  /** Live cursor state driven by `ghostCursorState.ts`. */
  readonly state: GhostCursorState;
  /** Optional resolved pixel coordinates on the canvas viewport. */
  readonly position?: { readonly x: number; readonly y: number } | null;
}

const TIER_COLORS: Readonly<Record<AgentActionTier, string>> = {
  safe: "var(--c-cyan-0)",
  risky: "var(--c-orange-0)",
  destructive: "var(--c-red-5)",
};

/**
 * Live in-app visual indicator showing where the connected AI agent (internal
 * or external MCP) is currently reading, hovering, or editing on the canvas.
 *
 * Strictly `pointer-events: none` so the user stays in full control at all times.
 */
export function AgentGhostCursor({ state, position }: AgentGhostCursorProps) {
  if (!state.visible) return null;

  const accent = TIER_COLORS[state.activeTier];
  const x = position?.x ?? state.target?.x;
  const y = position?.y ?? state.target?.y;
  const hasCoords = typeof x === "number" && typeof y === "number";

  return (
    <div
      data-testid="agent-ghost-cursor"
      data-phase={state.phase}
      data-tier={state.activeTier}
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 70,
      }}
    >
      <style>{`
        .sdex-agent-cursor {
          position: fixed;
          top: 0;
          left: 0;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;
          will-change: transform;
        }
        .sdex-agent-cursor-label {
          padding: 4px 10px;
          border-radius: 9999px;
          font-size: 12px;
          font-weight: 600;
          color: var(--c-sky-11);
          background: rgba(15, 23, 42, 0.9);
          border: 1px solid rgba(148, 163, 184, 0.3);
          box-shadow: 0 8px 22px rgba(0, 0, 0, 0.28);
          white-space: nowrap;
        }
        .sdex-agent-pulse {
          position: relative;
          display: inline-flex;
          width: 10px;
          height: 10px;
          border-radius: 9999px;
        }
        @media (prefers-reduced-motion: reduce) {
          .sdex-agent-cursor {
            transition: none;
          }
        }
      `}</style>

      <div
        className="sdex-agent-cursor"
        style={{
          transform: hasCoords
            ? `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`
            : "translate3d(24px, 72px, 0)",
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill={accent}
          stroke="#0f172a"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M4 3l7.2 17 2.6-6.2L20 11.2 4 3z" />
        </svg>

        <span className="sdex-agent-cursor-label">
          <span
            className="sdex-agent-pulse"
            style={{ backgroundColor: accent, marginInlineEnd: 6 }}
            aria-hidden="true"
          />
          {state.activeLabel ?? state.activeTool ?? "Agent active"}
        </span>
      </div>
    </div>
  );
}
