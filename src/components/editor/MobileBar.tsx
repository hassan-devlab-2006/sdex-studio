"use client";

import { Icon } from "./Icon";

type Sheet = null | "build" | "props";

/** Bottom navigation for phones: the side panels become full-screen sheets. */
export function MobileBar({ sheet, onSheet, saved, onSave, onPreview, onHome }: { sheet: Sheet; onSheet: (s: Sheet) => void; saved: boolean; onSave: () => void; onPreview: () => void; onHome: () => void }) {
  const item = (label: string, icon: string, active: boolean, onClick: () => void, testid?: string, hot = false) => (
    <button type="button" key={label} onClick={onClick} data-testid={testid} aria-pressed={active} className={`relative flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] ${active ? "text-white" : hot ? "text-[#18181a]" : "text-[#9c9ca7]"} ${hot ? "m-1.5 rounded-[10px] bg-[#f3f3f5] font-semibold" : ""}`}>
      <Icon name={icon} size={17} />
      {label}
    </button>
  );
  return (
    <nav aria-label="Mobile editor" data-testid="mobile-bar" className="fixed inset-x-0 bottom-0 z-40 flex h-[56px] items-stretch border-t border-[#2b2b30] bg-[#161618]">
      {item("Projects", "projects", false, onHome, "mb-home")}
      {item("Build", "components", sheet === "build", () => onSheet(sheet === "build" ? null : "build"), "mb-build")}
      {item("Edit", "settings", sheet === "props", () => onSheet(sheet === "props" ? null : "props"), "mb-props")}
      {item("Preview", "preview", false, onPreview, "mb-preview")}
      {item(saved ? "Saved" : "Save", saved ? "check" : "save", false, onSave, "save-btn", !saved)}
    </nav>
  );
}
