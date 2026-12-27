"use client";

import type { PermissionDecision } from "@/lib/agent/permissionPolicy";

export interface PermissionPromptCardProps {
  readonly toolName: string;
  readonly decision: PermissionDecision;
  readonly summary?: string;
  readonly onAllowOnce: () => void;
  readonly onAllowSession?: () => void;
  readonly onDeny: () => void;
}

/**
 * Compact inline approval prompt for risky or destructive agent / MCP actions.
 * Destructive actions intentionally omit the "Allow for session" shortcut.
 */
export function PermissionPromptCard({
  toolName,
  decision,
  summary,
  onAllowOnce,
  onAllowSession,
  onDeny,
}: PermissionPromptCardProps) {
  const isDestructive = decision.tier === "destructive";
  const accent = isDestructive ? "#ef4444" : "#f59e0b";

  return (
    <div
      dir="rtl"
      role="alertdialog"
      aria-labelledby="sdex-perm-title"
      data-testid="agent-permission-card"
      data-tier={decision.tier}
      style={{
        borderRadius: 12,
        padding: "12px 14px",
        background: "rgba(15, 23, 42, 0.96)",
        border: `1px solid ${accent}66`,
        color: "#f8fafc",
        boxShadow: "0 14px 36px rgba(0, 0, 0, 0.32)",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        maxWidth: 420,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <strong id="sdex-perm-title" style={{ fontSize: 13 }}>
          {isDestructive ? "تأكيد إجراء حساس" : "موافقة مطلوبة"}
        </strong>
        <code
          style={{
            fontSize: 11,
            padding: "2px 7px",
            borderRadius: 6,
            background: `${accent}22`,
            color: accent,
          }}
        >
          {toolName}
        </code>
      </div>

      <p style={{ margin: 0, fontSize: 12, color: "#cbd5e1", lineHeight: 1.5 }}>
        {summary ?? decision.reason}
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button
          type="button"
          onClick={onAllowOnce}
          style={{
            background: accent,
            color: "#0f172a",
            border: "none",
            borderRadius: 8,
            padding: "6px 12px",
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          اسمح مرة واحدة
        </button>

        {!isDestructive && onAllowSession && (
          <button
            type="button"
            onClick={onAllowSession}
            style={{
              background: "rgba(56, 189, 248, 0.16)",
              color: "#38bdf8",
              border: "1px solid rgba(56, 189, 248, 0.4)",
              borderRadius: 8,
              padding: "6px 12px",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            اسمح طول الجلسة
          </button>
        )}

        <button
          type="button"
          onClick={onDeny}
          style={{
            background: "transparent",
            color: "#e2e8f0",
            border: "1px solid rgba(148, 163, 184, 0.35)",
            borderRadius: 8,
            padding: "6px 12px",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          رفض
        </button>
      </div>
    </div>
  );
}
