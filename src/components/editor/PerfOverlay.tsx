"use client";

/** The counter's own window: what rendered, how many times, since the last reset. `?perf=1`. */

import { useEffect, useState } from "react";
import { renderRows, resetRenders, type RenderRow } from "@/lib/editor/renderCount";

export function PerfOverlay() {
  const [rows, setRows] = useState<RenderRow[]>([]);
  useEffect(() => {
    const tick = () => setRows(renderRows());
    tick();
    const id = window.setInterval(tick, 700);
    return () => window.clearInterval(id);
  }, []);
  const total = rows.reduce((n, row) => n + row.renders, 0);
  return (
    <div
      data-testid="perf-overlay"
      style={{
        position: "fixed",
        left: 8,
        bottom: 8,
        zIndex: 200,
        minWidth: 220,
        padding: "8px 10px",
        borderRadius: 8,
        border: "1px solid var(--line-2, var(--c-neutral-26))",
        background: "rgba(12,12,14,.92)",
        color: "var(--fg-2, var(--c-neutral-40))",
        font: "11px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace",
        pointerEvents: "auto",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <strong style={{ color: "var(--fg-1, var(--ink-primary))" }}>renders · {total}</strong>
        <button type="button" onClick={() => { resetRenders(); setRows([]); }} style={{ all: "unset", cursor: "pointer", textDecoration: "underline" }}>
          reset
        </button>
      </div>
      {rows.length === 0 && <div>type in the editor, then read this</div>}
      {rows.slice(0, 10).map((row) => (
        <div key={row.name} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <span>{row.name}</span>
          <span style={{ color: "var(--fg-1, var(--ink-primary))" }}>{row.renders}</span>
        </div>
      ))}
    </div>
  );
}
