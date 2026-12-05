"use client";

import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { AgentStatusPill } from "./Transparency";
import type { Device } from "@/lib/ast/types";
import { Icon } from "./Icon";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, Tooltip } from "../ui/primitives";

export function TopBar({
  projectName,
  onExport,
  onGuide,
  onHome,
  onTemplates,
  compact,
  onProjects,
  projectCount,
  onSettings,
  onPricing,
}: {
  onSettings?: () => void;
  onPricing?: () => void;
  onProjects?: () => void;
  projectCount?: number;
  compact?: boolean;
  projectName: string;
  onHome?: () => void;
  onTemplates?: () => void;
  onExport: () => void;
  onGuide?: () => void;
}) {
  /**
   * A packaged window has real window controls and a browser tab does not, so the tooltip says which
   * this is. Read after mount: branching on `typeof window` during render made the server and client
   * disagree about these titles, which is a hydration error and shows up as a red badge.
   */
  const [hasWindowBridge, setHasWindowBridge] = useState(false);
  useEffect(() => {
    setHasWindowBridge(typeof (window as unknown as { forgeDesktop?: { window?: unknown } }).forgeDesktop?.window === "function");
  }, []);
  return (
    <header className="flex flex-none flex-col border-b border-[color:var(--line-2)] bg-[var(--bg-1)]">
      {/* Title bar: this is a program someone installed, so it has a title bar and window controls. */}
      <div className={`relative flex flex-none items-center gap-3 ${compact ? "h-10 px-2.5" : "h-9 px-3"}`}>
        <button type="button" onClick={onHome} title="SDEX Studio" aria-label="SDEX Studio home" className="flex items-center gap-2 text-left">
          <Logo />
        </button>
        <span className="h-[14px] w-px bg-[var(--line-2)]" />
        <span className="truncate text-[length:var(--text-md)] text-[color:var(--fg-3)]" data-testid="title-project">{projectName}</span>
        <span className="pointer-events-none absolute inset-x-0 mx-auto w-max text-[length:var(--text-md)] font-medium text-[color:var(--fg-2)] max-sm:hidden">SDEX Studio</span>
        <div className="ml-auto flex items-center gap-1">
          {/* Only a packaged window has a window to control. In a browser these three did nothing. */}
          {hasWindowBridge && [["minimize", "Minimize"], ["maximize", "Maximize"], ["close", "Close"]].map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`win-${id}`}
              aria-label={label}
              title={label}
              onClick={() => {
                const bridge = (window as unknown as { forgeDesktop?: { window?: (a: string) => void } }).forgeDesktop;
                if (bridge?.window) bridge.window(id);
              }}
              className={`flex h-[26px] w-[34px] items-center justify-center rounded-[var(--radius-sm)] text-[color:var(--fg-3)] ${id === "close" ? "hover:bg-[var(--danger)] hover:text-white" : "hover:bg-[var(--bg-4)] hover:text-[color:var(--fg-1)]"}`}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                {id === "minimize" ? <path d="M2 5h6" /> : id === "maximize" ? <rect x="2" y="2" width="6" height="6" rx="1" /> : <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" />}
              </svg>
            </button>
          ))}
        </div>
      </div>
      {/* Menu bar: the actions that do not belong in the toolbar. */}
      <div className={`flex flex-none items-center gap-1 border-t border-[color:var(--line-1)] ${compact ? "h-8 px-2" : "h-8 px-3"}`}>
        <Menu>
          <MenuTrigger asChild><button type="button" data-testid="menu-file" className="h-[22px] rounded-[var(--radius-sm)] px-2 text-[length:var(--text-md)] text-[color:var(--fg-2)] hover:bg-[var(--bg-4)] hover:text-[color:var(--fg-1)] data-[state=open]:bg-[var(--bg-4)]">File</button></MenuTrigger>
          <MenuContent>
            {onTemplates && <MenuItem onSelect={onTemplates}>New from a template</MenuItem>}
            {onProjects && <MenuItem onSelect={onProjects}>My projects{typeof projectCount === "number" ? ` (${projectCount})` : ""}</MenuItem>}
            <MenuItem onSelect={onExport}>Export project</MenuItem>
            {onSettings && <><MenuSeparator /><MenuItem onSelect={onSettings}>Settings</MenuItem></>}
            {onPricing && <MenuItem onSelect={onPricing}>Plans</MenuItem>}
          </MenuContent>
        </Menu>
        <Menu>
          <MenuTrigger asChild><button type="button" data-testid="menu-view" className="h-[22px] rounded-[var(--radius-sm)] px-2 text-[length:var(--text-md)] text-[color:var(--fg-2)] hover:bg-[var(--bg-4)] hover:text-[color:var(--fg-1)] data-[state=open]:bg-[var(--bg-4)]">View</button></MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => { (document.querySelector('[data-testid="theme-toggle"]') as HTMLButtonElement | null)?.click(); }}>Switch light / dark</MenuItem>
            <MenuItem onSelect={() => { (document.querySelector('[data-testid="library-toggle"]') as HTMLButtonElement | null)?.click(); }}>Toggle the build panel</MenuItem>
            {onGuide && <MenuItem onSelect={onGuide}>Guide</MenuItem>}
          </MenuContent>
        </Menu>
        <Menu>
          <MenuTrigger asChild><button type="button" data-testid="menu-help" className="h-[22px] rounded-[var(--radius-sm)] px-2 text-[length:var(--text-md)] text-[color:var(--fg-2)] hover:bg-[var(--bg-4)] hover:text-[color:var(--fg-1)] data-[state=open]:bg-[var(--bg-4)]">Help</button></MenuTrigger>
          <MenuContent>
            {onGuide && <MenuItem onSelect={onGuide}>How this works</MenuItem>}
            <MenuItem onSelect={() => { (document.querySelector('[data-testid="guide-btn"]') as HTMLButtonElement | null)?.click(); }}>Open the guide panel</MenuItem>
          </MenuContent>
        </Menu>

        <div className="ml-auto flex items-center gap-2">
          {onGuide && !compact && (
            <Tooltip label="Guide"><button type="button" onClick={onGuide} data-testid="guide-btn" aria-label="Guide" className="flex h-[24px] w-[24px] items-center justify-center rounded-[var(--radius-sm)] text-[color:var(--fg-3)] hover:bg-[var(--bg-4)] hover:text-[color:var(--fg-1)]"><Icon name="help" size={16} /></button></Tooltip>
          )}
          {!compact && <ThemeToggle />}
          {!compact && <div className="h-[16px] w-px bg-[var(--line-2)]" />}
          {!compact && (
            <Menu>
              <MenuTrigger asChild>
                <button type="button" data-testid="account-menu" aria-label="Account menu" className="flex items-center gap-2 rounded-[var(--radius-sm)] px-1.5 py-0.5 hover:bg-[var(--bg-4)] data-[state=open]:bg-[var(--bg-4)]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[color:var(--line-2)] bg-[var(--bg-3)] text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-2)]">G</span>
                  <span className="text-[length:var(--text-md)] text-[color:var(--fg-2)]">Guest</span>
                </button>
              </MenuTrigger>
              <MenuContent>
                {onProjects && <MenuItem onSelect={onProjects}>My projects{typeof projectCount === "number" ? ` (${projectCount})` : ""}</MenuItem>}
                {onSettings && <MenuItem onSelect={onSettings}>Settings</MenuItem>}
                {onPricing && <MenuItem onSelect={onPricing}>Plans</MenuItem>}
                {onGuide && <MenuItem onSelect={onGuide}>Guide</MenuItem>}
                <MenuSeparator />
                <MenuItem onSelect={() => { (document.querySelector('[data-testid="theme-toggle"]') as HTMLButtonElement | null)?.click(); }}>Switch light / dark</MenuItem>
                <MenuItem onSelect={onExport}>Export project</MenuItem>
              </MenuContent>
            </Menu>
          )}
          <button
            onClick={onExport}
            className="flex h-[26px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--border)] bg-[var(--bg-raised)] px-3 text-[length:var(--text-md)] font-medium text-[color:var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <Icon name="export" size={14} strokeWidth={1.8} />
            Export
          </button>
        </div>
      </div>
      <span className="sr-only">{projectName}</span>
    </header>
  );
}

export function Rail({
  active,
  collapsed = false,
  onToggle,
  onOpenLibrary,
  onOpenCharacters,
  onProjects,
  onAgents,
  onSettings,
  onPricing,
  onHelp,
}: {
  active: string;
  collapsed?: boolean;
  onToggle?: () => void;
  onOpenLibrary: () => void;
  onOpenCharacters?: () => void;
  onProjects: () => void;
  onAgents: () => void;
  onSettings: () => void;
  onPricing: () => void;
  onHelp: () => void;
}) {
  // One rail, grouped the way people think about the work: what they work on, what they build with, what they buy.
  const groups: { label: string; items: [string, string][] }[] = [
    { label: "Work", items: [["projects", "Projects"]] },
    { label: "Build", items: [["library", "Library"], ["agents", "Agents"], ["user", "Characters"]] },
    { label: "Account", items: [["card", "Plans"], ["settings", "Settings"]] },
  ];
  const handlers: Record<string, () => void> = {
    projects: onProjects,
    library: onOpenLibrary,
    user: () => onOpenCharacters?.(),
    agents: onAgents,
    settings: onSettings,
    card: onPricing,
  };
  return (
    <nav aria-label="Workspace" className="flex w-[var(--rail-w)] min-w-[var(--rail-w)] flex-col border-r border-[color:var(--bg-4)] bg-[var(--bg-canvas)] px-2 py-3 transition-[width] duration-150">
      {groups.map((g, gi) => (
        <div key={g.label} className={gi ? "mt-2 border-t border-[var(--bg-raised)] pt-2" : ""}>
          <div className={`px-1 pb-1 text-[8.5px] font-medium uppercase tracking-[0.14em] text-[color:var(--fg-4)] ${collapsed ? "sr-only" : ""}`}>{g.label}</div>
          <div className="flex flex-col gap-1">
            {g.items.map(([icon, label]) => (
              <Tooltip key={icon} label={label}>
              <button
                onClick={handlers[icon]}
                title={label}
                aria-current={active === icon ? "page" : undefined}
                className={`relative flex h-[48px] flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] text-[9.5px] transition-colors ${
                  active === icon
                    ? "bg-[var(--bg-raised)] text-[color:var(--fg-1)]"
                    : "text-[color:var(--fg-3)] hover:bg-[var(--bg-2)] hover:text-[color:var(--fg-2)]"
                }`}
              >
                {active === icon && <span className="absolute left-0 top-[10px] bottom-[10px] w-[2px] rounded-full bg-[var(--text-primary)]" />}
                <Icon name={icon} size={16} />
                {!collapsed && <span className="leading-none">{label}</span>}
              </button>
              </Tooltip>
            ))}
          </div>
        </div>
      ))}
      <div className="flex-1" />
      {onToggle && (
        <button type="button" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} className="mb-1 flex h-[32px] items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--bg-2)] hover:text-[color:var(--fg-2)]">
          <span className={`inline-block transition-transform ${collapsed ? "rotate-180" : ""}`}><Icon name="chevron" size={14} /></span>
        </button>
      )}
      <button type="button" onClick={onHelp} title="Help" className="flex h-[44px] flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] text-[9.5px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-2)] hover:text-[color:var(--fg-2)]">
        <Icon name="help" size={16} />
        {!collapsed && <span className="leading-none">Help</span>}
      </button>
    </nav>
  );
}

export function BottomBar({
  device,
  onDeviceChange,
  zoom,
  onZoomChange,
  effectiveScale,
  onPreview,
  onSave,
  saveState,
  dirty,
  saveError,
  savedAt,
  onVersions,
}: {
  device: Device;
  onDeviceChange: (device: Device) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  effectiveScale?: number;
  onPreview: () => void;
  onSave: () => void | Promise<boolean | void>;
  saveState: "idle" | "saving" | "saved" | "failed";
  dirty: boolean;
  saveError?: string | null;
  savedAt?: number | null;
  onVersions: () => void;
}) {
  return (
    <footer className="flex h-11 flex-none items-center gap-3 border-t border-[color:var(--line-2)] bg-[var(--bg-1)] px-3">
      {/* Status bar: what state this document is in, always visible, never a guess. */}
      <span className="flex items-center gap-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-3)]" data-testid="save-state" data-state={saveState} title={saveError ?? (savedAt ? `Saved at ${new Date(savedAt).toLocaleTimeString()}` : undefined)}>
        <span className={`h-[6px] w-[6px] rounded-full ${saveState === "saved" && !dirty ? "bg-[var(--success)]" : saveState === "failed" ? "bg-[var(--danger)]" : "bg-[var(--text-muted)]"}`} />
        {saveState === "saving" ? "Saving..." : saveState === "failed" ? `Save failed: ${saveError ?? "unknown error"}` : dirty ? "Unsaved changes" : "All changes saved"}
      </span>
      <span className="h-[14px] w-px bg-[var(--line-2)]" />
      <div className="flex gap-px rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-0.5">
        {(["desktop", "tablet", "mobile"] as Device[]).map((item) => (
          <button
            key={item}
            onClick={() => onDeviceChange(item)}
            title={item}
            className={`flex h-[26px] w-[32px] items-center justify-center rounded-[var(--radius-sm)] ${
              device === item ? "bg-[var(--bg-4)] text-[color:var(--fg-1)]" : "text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"
            }`}
          >
            <Icon name={item} size={14} />
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2.5 font-mono text-[length:var(--text-sm)] text-[var(--text-secondary)]">
        <button
          onClick={() => onZoomChange(Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10))}
          aria-label="Zoom out"
          className="flex h-[24px] w-[24px] items-center justify-center rounded-[var(--radius-sm)] border border-[color:var(--line-1)] text-[length:var(--text-sm)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
        >
          −
        </button>
        <span className="w-[42px] text-center" title="Zoom, including the fit scale of the preview in this frame">{Math.round((effectiveScale ?? zoom) * 100)}%</span>
        <button
          onClick={() => onZoomChange(Math.min(1.5, Math.round((zoom + 0.1) * 10) / 10))}
          aria-label="Zoom in"
          className="flex h-[24px] w-[24px] items-center justify-center rounded-[var(--radius-sm)] border border-[color:var(--line-1)] text-[length:var(--text-sm)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
        >
          +
        </button>
      </div>

      <div className="mx-auto flex min-w-0 items-center gap-3">
      </div>

      <div className="flex flex-none items-center gap-2">
        <button
          onClick={onVersions}
          className="flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-3 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]"
        >
          <Icon name="layers" size={14} />
          Versions
        </button>
        <button
          onClick={onPreview}
          className="flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-3 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]"
        >
          <Icon name="preview" size={14} />
          Preview
        </button>
        <button
          onClick={onSave}
          data-testid="save-btn"
          title="Save (Ctrl+S). Nothing is saved until you press this, and Saved appears only after storage confirms the write."
          className={`flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-[length:var(--text-sm)] ${!dirty && saveState === "saved" ? "border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]" : "border-[color:var(--accent)] bg-[var(--accent)] font-semibold text-[color:var(--text-primary)] hover:bg-[var(--accent-hover)]"}`}
        >
          <Icon name={saveState === "saving" ? "save" : saveState === "failed" ? "save" : dirty ? "save" : "check"} size={14} />
          {saveState === "saving" ? "Saving..." : saveState === "failed" ? "Retry save" : dirty ? "Save changes" : "Saved"}
        </button>
      </div>
    </footer>
  );
}
