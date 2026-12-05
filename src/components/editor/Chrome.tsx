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
  onAgent,
  agentOpen,
  onImport,
  userName,
}: {
  onImport?: () => void;
  userName?: string;
  onAgent?: () => void;
  agentOpen?: boolean;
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
    <header
      className="flex flex-none items-center gap-3 border-b border-[color:var(--border)] bg-[var(--bg-app)] px-3"
      style={{ height: "var(--h-header)" }}
    >
      {/* One title bar. The product name appears once, in the wordmark. */}
      <button type="button" onClick={onHome} title="SDEX Studio" aria-label="SDEX Studio home" className="flex items-center gap-2 text-left">
        <Logo />
      </button>
      <span className="h-[14px] w-px bg-[var(--line-2)]" />
      <span className="truncate text-[length:var(--text-md)] text-[color:var(--fg-3)]" data-testid="title-project">{projectName}</span>
      {onImport && (
        <Tooltip label="Bring in a folder or a repository">
          <button
            type="button"
            onClick={onImport}
            data-testid="import-project"
            className="ml-1 flex h-[28px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] px-2 text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-2)] hover:bg-[var(--bg-hover)] hover:text-[color:var(--fg-1)]"
          >
            <Icon name="export" size={13} /> Import
          </button>
        </Tooltip>
      )}
      <div className="ml-auto flex items-center gap-2">
        {onGuide && !compact && (
          <Tooltip label="Guide"><button type="button" onClick={onGuide} data-testid="guide-btn" aria-label="Guide" className="flex h-[36px] w-[36px] items-center justify-center rounded-[var(--radius-sm)] text-[color:var(--fg-3)] hover:bg-[var(--bg-hover)] hover:text-[color:var(--fg-1)]"><Icon name="help" size={16} /></button></Tooltip>
        )}
        {!compact && <ThemeToggle />}
        {!compact && <div className="h-[16px] w-px bg-[var(--line-2)]" />}
        {!compact && (
          <Menu>
            <MenuTrigger asChild>
              <button type="button" data-testid="account-menu" aria-label="Account menu" className="flex items-center gap-2 rounded-[var(--radius-sm)] px-1.5 py-0.5 hover:bg-[var(--bg-hover)] data-[state=open]:bg-[var(--bg-hover)]">
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[color:var(--line-2)] bg-[var(--bg-raised)] text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-2)]">G</span>
                <span className="text-[length:var(--text-md)] text-[color:var(--fg-2)]">{userName || "Guest"}</span>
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
        {/* The one way into the agent, and it says what it is. Nothing inside the canvas opens the pane. */}
        {onAgent && !compact && (
          <button
            type="button"
            data-testid="agent-toggle"
            onClick={onAgent}
            aria-pressed={agentOpen}
            title={agentOpen ? "Close the agent pane" : "Open the agent pane: ask for a change in words"}
            className={`flex h-[36px] items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-[length:var(--text-md)] font-medium ${agentOpen ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-0)]" : "border-[color:var(--border)] bg-[var(--bg-raised)] text-[color:var(--text-primary)] hover:bg-[var(--bg-hover)]"}`}
          >
            <Icon name="agents" size={14} />
            Agent
          </button>
        )}
        <button
          onClick={onExport}
          className="flex h-[36px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--border)] bg-[var(--bg-raised)] px-3 text-[length:var(--text-md)] font-medium text-[color:var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >Export</button>
        <div className="ml-1 flex items-center gap-1">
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
              className={`flex h-[36px] w-[36px] items-center justify-center rounded-[var(--radius-sm)] text-[color:var(--fg-3)] ${id === "close" ? "hover:bg-[var(--danger)] hover:text-white" : "hover:bg-[var(--bg-hover)] hover:text-[color:var(--fg-1)]"}`}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                {id === "minimize" ? <path d="M2 5h6" /> : id === "maximize" ? <rect x="2" y="2" width="6" height="6" rx="1" /> : <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" />}
              </svg>
            </button>
          ))}
        </div>
      </div>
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
  // Two zones, because the rail does two different things: above the divider are the destinations
  // that fill the left panel, below it the screens that take over the workspace.
  const groups: { label: string; items: [string, string][] }[] = [
    { label: "Edit", items: [["projects", "Projects"], ["library", "Library"], ["user", "Characters"]] },
    { label: "App", items: [["agents", "Agents"], ["card", "Plans"], ["settings", "Settings"]] },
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
    <nav aria-label="Workspace" className="flex w-[var(--rail-w)] min-w-[var(--rail-w)] flex-col border-r border-[color:var(--bg-4)] bg-[var(--bg-canvas)] px-2 py-3 transition-[width] duration-[var(--motion-hover)]">
      {groups.map((g, gi) => (
        <div key={g.label} className={gi ? "mt-3 border-t border-[color:var(--line-2)] pt-3" : ""}>
          <div className={`px-1 pb-1 text-[length:var(--text-xs)] font-medium text-[color:var(--fg-4)] ${collapsed ? "sr-only" : ""}`}>{g.label}</div>
          <div className="flex flex-col gap-1">
            {g.items.map(([icon, label]) => (
              <Tooltip key={icon} label={label}>
              <button
                onClick={handlers[icon]}
                title={label}
                aria-current={active === icon ? "page" : undefined}
                className={`relative flex h-[48px] flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] text-[length:var(--text-xs)] transition-colors ${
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
      <button type="button" onClick={onHelp} title="Help" className="flex h-[44px] flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] text-[length:var(--text-xs)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-2)] hover:text-[color:var(--fg-2)]">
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
  savedWhere,
  autosave,
  onToggleAutosave,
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
  savedWhere?: "server" | "cache" | "file" | null;
  autosave?: boolean;
  onToggleAutosave?: () => void;
  onVersions: () => void;
}) {
  return (
    <footer className="flex h-11 flex-none items-center gap-3 border-t border-[color:var(--line-2)] bg-[var(--bg-1)] px-3">
      {/* Status bar: what state this document is in, always visible, never a guess. */}
      <span
        className={`flex items-center gap-1.5 text-[length:var(--text-sm)] ${saveState === "failed" ? "text-[color:var(--danger)]" : "text-[color:var(--fg-3)]"}`}
        data-testid="save-state"
        data-state={saveState}
        data-where={savedWhere ?? "none"}
        title={saveError ?? (savedAt ? `Saved at ${new Date(savedAt).toLocaleTimeString()}` : undefined)}
      >
        <span className={`h-[6px] w-[6px] rounded-full ${saveState === "saved" && !dirty ? "bg-[var(--success)]" : saveState === "failed" ? "bg-[var(--danger)]" : "bg-[var(--text-muted)]"}`} />
        {saveState === "saving"
          ? "Saving..."
          : saveState === "failed"
            ? `Not saved: ${saveError ?? "the save did not complete"}`
            : dirty
              ? "Unsaved changes"
              : savedWhere === "server"
                ? "Saved to the server"
                : savedWhere === "file"
                  ? "Saved to your file"
                  : savedWhere === "cache"
                    ? "Saved in this browser"
                    : "All changes saved"}
      </span>
      {onToggleAutosave && (
        <button
          type="button"
          onClick={onToggleAutosave}
          data-testid="autosave-toggle"
          aria-pressed={autosave}
          title={autosave ? "Autosave is on: changes save themselves a second after you stop" : "Autosave is off: changes stay unsaved until you press Save"}
          className={`flex h-6 items-center gap-1.5 rounded-full border px-2 text-[length:var(--text-sm)] ${autosave ? "border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]" : "border-[color:var(--line-2)] bg-transparent text-[color:var(--text-muted)] hover:text-[color:var(--fg-2)]"}`}
        >
          <span className={`relative h-[10px] w-[18px] rounded-full ${autosave ? "bg-[var(--accent)]" : "bg-[var(--bg-raised)]"}`}>
            <span className={`absolute top-[1px] h-[8px] w-[8px] rounded-full bg-[var(--text-primary)] ${autosave ? "left-[9px]" : "left-[1px]"}`} />
          </span>
          Autosave
        </button>
      )}
      <span className="h-[14px] w-px bg-[var(--line-2)]" />
      <div className="flex gap-px rounded-[var(--radius-sm)] bg-[var(--bg-raised)] p-0.5">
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

      <div className="mx-auto flex min-w-0 items-center gap-3">
      </div>

      <div className="flex flex-none items-center gap-2">
        {/* Zoom is a viewport control, so it sits at the canvas end of the bar with the other
            canvas actions, not under the left panel. */}
        <div data-testid="canvas-zoom" className="flex items-center gap-2 font-mono text-[length:var(--text-sm)] text-[var(--text-secondary)]">
          <button
            onClick={() => onZoomChange(Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10))}
            aria-label="Zoom out"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-[var(--radius-sm)] border border-[color:var(--line-1)] text-[length:var(--text-sm)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
          >
            −
          </button>
          <span className="w-[42px] text-center" title="Zoom: how large the preview is drawn">{Math.round((effectiveScale ?? zoom) * 100)}%</span>
          <button
            onClick={() => onZoomChange(Math.min(1.5, Math.round((zoom + 0.1) * 10) / 10))}
            aria-label="Zoom in"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-[var(--radius-sm)] border border-[color:var(--line-1)] text-[length:var(--text-sm)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
          >
            +
          </button>
        </div>
        <span aria-hidden className="h-[16px] w-px bg-[var(--line-2)]" />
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
          title="Save this project now (Ctrl+S)"
          className={`flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-[length:var(--text-sm)] ${!dirty && saveState === "saved" ? "border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]" : "border-[color:var(--accent)] bg-[var(--accent)] font-semibold text-[color:var(--text-primary)] hover:bg-[var(--accent-hover)]"}`}
        >
          <Icon name={saveState === "saving" ? "save" : saveState === "failed" ? "save" : dirty ? "save" : "check"} size={14} />
          {saveState === "saving" ? "Saving..." : saveState === "failed" ? "Retry save" : dirty ? "Save changes" : "Saved"}
        </button>
      </div>
    </footer>
  );
}
