"use client";

import type { AgentActionTier, AgentActivityItem } from "@/lib/agent/ghostCursorState";

export interface AgentActivityDrawerProps {
  readonly open: boolean;
  readonly items: readonly AgentActivityItem[];
  readonly running?: boolean;
  readonly paused?: boolean;
  readonly onPause?: () => void;
  readonly onResume?: () => void;
  readonly onStop?: () => void;
  readonly onRollback?: () => void;
  readonly onClose?: () => void;
}

const TIER_LABELS: Readonly<Record<AgentActionTier, string>> = {
  safe: "آمن",
  risky: "مراجعة",
  destructive: "حذر",
};

const TIER_BG: Readonly<Record<AgentActionTier, string>> = {
  safe: "rgba(56, 189, 248, 0.16)",
  risky: "rgba(245, 158, 11, 0.18)",
  destructive: "rgba(239, 68, 68, 0.2)",
};

const TIER_FG: Readonly<Record<AgentActionTier, string>> = {
  safe: "var(--c-cyan-0)",
  risky: "var(--c-amber-3)",
  destructive: "var(--c-red-7)",
};

/**
 * Compact transparency drawer displaying every visible agent step, its risk tier,
 * live Pause/Resume/Stop controls, and a 1-click session rollback action.
 */
export function AgentActivityDrawer({
  open,
  items,
  running = false,
  paused = false,
  onPause,
  onResume,
  onStop,
  onRollback,
  onClose,
}: AgentActivityDrawerProps) {
  if (!open) return null;

  const reversed = [...items].reverse();

  return (
    <aside
      dir="rtl"
      data-testid="agent-activity-drawer"
      aria-label="سجل حركة الوكيل"
      style={{
        position: "fixed",
        insetBlockEnd: 16,
        insetInlineEnd: 16,
        width: "min(360px, 92vw)",
        maxHeight: "62vh",
        display: "flex",
        flexDirection: "column",
        borderRadius: 14,
        background: "rgba(15, 23, 42, 0.94)",
        color: "var(--c-sky-11)",
        border: "1px solid rgba(148, 163, 184, 0.24)",
        boxShadow: "0 18px 42px rgba(0, 0, 0, 0.36)",
        zIndex: 65,
        overflow: "hidden",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          padding: "10px 14px",
          borderBlockEnd: "1px solid rgba(148, 163, 184, 0.18)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <strong style={{ fontSize: 13 }}>حركة الوكيل المباشرة</strong>
          <span style={{ fontSize: 11, color: "var(--c-sky-4)" }}>({items.length})</span>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق سجل الحركة"
            style={{
              background: "transparent",
              border: "none",
              color: "var(--c-sky-7)",
              cursor: "pointer",
              fontSize: 14,
              padding: "2px 6px",
            }}
          >
            ✕
          </button>
        )}
      </header>

      {(running || paused || onRollback) && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            padding: "8px 14px",
            borderBlockEnd: "1px solid rgba(148, 163, 184, 0.14)",
          }}
        >
          {running && !paused && onPause && (
            <button
              type="button"
              onClick={onPause}
              style={{
                background: "rgba(245, 158, 11, 0.2)",
                color: "var(--c-amber-3)",
                border: "1px solid rgba(245, 158, 11, 0.4)",
                borderRadius: 8,
                padding: "4px 10px",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              إيقاف مؤقت
            </button>
          )}
          {paused && onResume && (
            <button
              type="button"
              onClick={onResume}
              style={{
                background: "rgba(56, 189, 248, 0.2)",
                color: "var(--c-cyan-0)",
                border: "1px solid rgba(56, 189, 248, 0.4)",
                borderRadius: 8,
                padding: "4px 10px",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              استكمال
            </button>
          )}
          {(running || paused) && onStop && (
            <button
              type="button"
              onClick={onStop}
              style={{
                background: "rgba(239, 68, 68, 0.2)",
                color: "var(--c-red-7)",
                border: "1px solid rgba(239, 68, 68, 0.4)",
                borderRadius: 8,
                padding: "4px 10px",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              إيقاف
            </button>
          )}
          {onRollback && items.length > 0 && (
            <button
              type="button"
              onClick={onRollback}
              style={{
                background: "rgba(148, 163, 184, 0.16)",
                color: "var(--c-sky-9)",
                border: "1px solid rgba(148, 163, 184, 0.35)",
                borderRadius: 8,
                padding: "4px 10px",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              تراجع عن الجلسة
            </button>
          )}
        </div>
      )}

      <div
        style={{
          overflowY: "auto",
          padding: "8px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        {reversed.length === 0 ? (
          <p style={{ margin: 8, fontSize: 12, color: "var(--c-sky-4)", textAlign: "center" }}>
            مفيش حركات للوكيل لسه.
          </p>
        ) : (
          reversed.map((item) => (
            <div
              key={item.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "7px 10px",
                borderRadius: 10,
                background: "rgba(30, 41, 59, 0.72)",
                fontSize: 12,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 500, color: "#f1f5f9" }}>{item.label}</div>
                <div style={{ fontSize: 11, color: "var(--c-sky-4)" }}>{item.toolName}</div>
              </div>
              <span
                style={{
                  flexShrink: 0,
                  padding: "2px 8px",
                  borderRadius: 9999,
                  fontSize: 11,
                  fontWeight: 600,
                  background: TIER_BG[item.tier],
                  color: TIER_FG[item.tier],
                }}
              >
                {TIER_LABELS[item.tier]}
              </span>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
