"use client";

import { useEffect, useState } from "react";

const KEY = "forge-theme";

export function ThemeToggle() {
  const [light, setLight] = useState(false);
  useEffect(() => {
    setLight(document.documentElement.dataset.theme === "light");
  }, []);
  function toggle() {
    const next = !light;
    setLight(next);
    document.documentElement.dataset.theme = next ? "light" : "dark";
    try { window.localStorage.setItem(KEY, next ? "light" : "dark"); } catch { /* ignore */ }
  }
  return (
    <button
      onClick={toggle}
      data-testid="theme-toggle"
      aria-label={light ? "Switch to dark theme" : "Switch to light theme"}
      title={light ? "Switch to dark" : "Switch to light"}
      className="flex h-[28px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)] hover:text-[color:var(--fg-1)]"
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        {light ? <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /> : <g><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></g>}
      </svg>
      {light ? "Dark" : "Light"}
    </button>
  );
}
