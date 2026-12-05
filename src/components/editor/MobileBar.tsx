"use client";

import { Icon } from "./Icon";

type Sheet = null | "build" | "props";

/** Bottom navigation for phones: the side panels become full-screen sheets. */
export function MobileBar({ sheet, onSheet, saveState, dirty, onSave, onPreview, onHome }: { sheet: Sheet; onSheet: (s: Sheet) => void; saveState: "idle" | "saving" | "saved" | "failed"; dirty: boolean; onSave: () => void; onPreview: () => void; onHome: () => void }) {
  const item = (label: string, icon: string, active: boolean, onClick: () => void, testid?: string, hot = false) => (
    <button type="button" key={label} onClick={onClick} data-testid={testid} aria-pressed={active} className={`relative flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-[length:var(--text-sm)] ${active ? "text-white" : hot ? "text-[color:var(--bg-0)]" : "text-[color:var(--fg-3)]"} ${hot ? "m-1.5 rounded-[var(--radius-md)] bg-[var(--fg-1)] font-semibold" : ""}`}>
      <Icon name={icon} size={16} />
      {label}
    </button>
  );
  return (
    <nav aria-label="Mobile editor" data-testid="mobile-bar" className="fixed inset-x-0 bottom-0 z-40 flex h-[56px] items-stretch border-t border-[color:var(--line-1)] bg-[var(--bg-1)]">
      {item("Projects", "projects", false, onHome, "mb-home")}
      {item("Build", "components", sheet === "build", () => onSheet(sheet === "build" ? null : "build"), "mb-build")}
      {item("Edit", "settings", sheet === "props", () => onSheet(sheet === "props" ? null : "props"), "mb-props")}
      {item("Preview", "preview", false, onPreview, "mb-preview")}
      {item(saveState === "saving" ? "Saving..." : saveState === "failed" ? "Retry" : dirty ? "Save" : "Saved", dirty || saveState === "failed" ? "save" : "check", false, onSave, "save-btn", dirty || saveState === "failed")}
    </nav>
  );
}
