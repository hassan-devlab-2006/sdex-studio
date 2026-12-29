"use client";

import { Slot } from "../shell/Slot";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { AgentStatusPill } from "./Transparency";
import type { Device } from "@/lib/ast/types";
import { Icon } from "./Icon";
import {
  ChevronDown, Code2, Download, FolderOpen, Frame, Sparkles, Square, SquarePlus, Type, Upload, type LucideIcon,
} from "lucide-react";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, Tooltip } from "../ui/primitives";

export function TopBar({
  projectName,
  pageLabel,
  onExport,
  onCode,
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
  onAddFrame,
  onOpenInsert,
  onInsertText,
  onInsertShape,
  onDownload,
  onOpenLibrary,
  onOpenCharacters,
  onAgents,
  userName,
  home,
}: {
  home?: boolean;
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
  pageLabel?: string;
  onHome?: () => void;
  onTemplates?: () => void;
  onExport: () => void;
  onCode?: () => void;
  onGuide?: () => void;
  onAddFrame?: () => void;
  onOpenInsert?: () => void;
  onInsertText?: () => void;
  onInsertShape?: () => void;
  onDownload?: () => void;
  onOpenLibrary?: () => void;
  onOpenCharacters?: () => void;
  onAgents?: () => void;
}) {
  const icon = (Icon: LucideIcon, label: string, onClick?: () => void, testid?: string) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      data-testid={testid}
      className="flex h-[28px] w-[28px] flex-none items-center justify-center rounded-[7px] text-[var(--c-neutral-35)] transition-colors duration-100 hover:bg-[var(--c-neutral-11)] hover:text-white"
    >
      <Icon size={16} strokeWidth={1.5} />
    </button>
  );

  const chip = (
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          className="flex h-[28px] min-w-0 items-center gap-1.5 rounded-[8px] border border-white/10 bg-white/[0.04] ps-2.5 pe-2 text-[12.5px] font-medium text-[#f2f2f4] transition-colors hover:border-white/16 hover:bg-white/[0.07] data-[state=open]:bg-white/[0.07]"
        >
          <span data-testid="title-project" className="max-w-[170px] truncate">{home ? "All projects" : projectName}</span>
          <ChevronDown size={14} strokeWidth={1.5} className="flex-none text-[var(--c-neutral-35)]" />
        </button>
      </MenuTrigger>
      <MenuContent>
        {onHome && <MenuItem data-testid="title-home" onSelect={onHome}>Home</MenuItem>}
        {onProjects && <MenuItem onSelect={onProjects}>My projects{typeof projectCount === "number" ? ` (${projectCount})` : ""}</MenuItem>}
        {onTemplates && <MenuItem onSelect={onTemplates}>Templates</MenuItem>}
        <MenuSeparator />
        {onOpenLibrary && <MenuItem data-testid="menu-library" onSelect={onOpenLibrary}>Library</MenuItem>}
        {onOpenCharacters && <MenuItem data-testid="menu-characters" onSelect={onOpenCharacters}>Characters</MenuItem>}
        {onAgents && <MenuItem data-testid="menu-agents" onSelect={onAgents}>Agents</MenuItem>}
        <MenuSeparator />
        {onImport && <MenuItem onSelect={onImport}>Bring in a folder or repository</MenuItem>}
        <MenuItem onSelect={onExport}>Export project</MenuItem>
        <MenuSeparator />
        {onSettings && <MenuItem onSelect={onSettings}>Settings</MenuItem>}
        {onPricing && <MenuItem onSelect={onPricing}>Pricing</MenuItem>}
        {onGuide && <MenuItem data-testid="guide-btn" onSelect={onGuide}>Guide</MenuItem>}
        <MenuItem onSelect={() => window.dispatchEvent(new CustomEvent("sdex-open-menu", { detail: "trash" }))}>Trash</MenuItem>
      </MenuContent>
    </Menu>
  );

  // On the home screen there is no project to edit, so the bar keeps the workspace, the account and
  // the two pages a person actually needs from here. The sections themselves are drawn by the home
  // screen into its own slot, so the whole app has one row of chrome above the work.
  if (home) {
    return (
      <>
        <Slot id="frame-title" fallback={(k) => <header className="flex flex-none items-center gap-3 border-b border-[color:var(--border)] bg-[var(--bg-app)] px-3" style={{ height: "var(--h-header)" }}>{k}</header>}>
          <div className="hidden items-center gap-2 sm:flex">{chip}</div>
        </Slot>
        <Slot id="frame-center" fallback={() => <></>}><></></Slot>
        <Slot id="frame-actions" fallback={(k) => <>{k}</>}>
          <div className="flex items-center gap-1.5">
            {onGuide && (
              <button type="button" data-testid="guide-btn" onClick={onGuide} className="flex h-[28px] items-center rounded-[8px] px-2.5 text-[12.5px] text-[var(--c-sky-6)] transition-colors hover:bg-white/[0.06] hover:text-white">Guide</button>
            )}
            {onPricing && (
              <button type="button" data-testid="home-pricing" onClick={onPricing} className="hidden h-[28px] items-center rounded-[8px] px-2.5 text-[12.5px] text-[var(--c-sky-6)] transition-colors hover:bg-white/[0.06] hover:text-white sm:flex">Pricing</button>
            )}
            <span className="ms-1 flex h-[26px] w-[26px] items-center justify-center rounded-full border border-white/12 bg-[linear-gradient(150deg,var(--c-sky-3),var(--c-sky-2))] text-[10.5px] font-semibold text-[#e6e9f0]">
              {(userName || "H").slice(0, 1).toUpperCase()}
            </span>
          </div>
        </Slot>
      </>
    );
  }

  const left = (
    <div className="flex min-w-0 items-center gap-1.5" style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}>
      {chip}
      <span aria-hidden className="mx-1 h-[18px] w-px flex-none bg-[var(--c-neutral-15)]" />
      {icon(Frame, "Add a frame", onAddFrame, "insert-frame")}
      {icon(SquarePlus, "Insert a part", onOpenInsert, "insert-open")}
      {icon(Type, "Add text", onInsertText, "insert-text")}
      {icon(Square, "Add a shape", onInsertShape, "insert-shape")}
      <span aria-hidden className="mx-1 h-[18px] w-px flex-none bg-[var(--c-neutral-15)]" />
      {onImport && (
        <button
          type="button"
          onClick={onImport}
          data-testid="import-project"
          title="Bring in a folder or a repository"
          className="flex h-[28px] flex-none items-center gap-1.5 rounded-[7px] px-2 text-[12px] text-[var(--c-neutral-42)] transition-colors hover:bg-[var(--c-neutral-11)] hover:text-white"
        ><Upload size={15} strokeWidth={1.5} />Import</button>
      )}
      {onDownload && (
        <button
          type="button"
          onClick={onDownload}
          data-testid="download-template"
          title="Browse templates and download one"
          className="flex h-[28px] flex-none items-center gap-1.5 rounded-[7px] px-2 text-[12px] text-[var(--c-neutral-42)] transition-colors hover:bg-[var(--c-neutral-11)] hover:text-white"
        ><Download size={15} strokeWidth={1.5} />Get template</button>
      )}
    </div>
  );

  // The project is named once, in the chip on the left. The centre carries the page only.
  const centre = (
    <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--c-neutral-33)]">
      <span className="max-w-[220px] truncate text-[#a8a8a8]" data-testid="title-page">{pageLabel ?? "Page"}</span>
    </div>
  );

  const right = (
    <div className="flex items-center gap-2">
      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            data-testid="account-menu"
            aria-label="Account menu"
            className="flex h-[28px] items-center gap-1 rounded-[7px] px-1 hover:bg-[var(--c-neutral-11)]"
          >
            <span className="flex h-[22px] w-[22px] items-center justify-center rounded-[6px] bg-[var(--c-neutral-18)] text-[10px] font-semibold text-[var(--c-neutral-43)]">
              {(userName || "G").slice(0, 1).toUpperCase()}
            </span>
            <span className="flex h-[22px] w-[22px] items-center justify-center rounded-[6px] bg-[#1f1f1f] text-[10px] font-semibold text-[var(--c-neutral-35)]">+</span>
          </button>
        </MenuTrigger>
        <MenuContent>
          {onProjects && <MenuItem onSelect={onProjects}>My projects{typeof projectCount === "number" ? ` (${projectCount})` : ""}</MenuItem>}
          {onSettings && <MenuItem onSelect={onSettings}>Settings</MenuItem>}
          {onPricing && <MenuItem onSelect={onPricing}>Pricing</MenuItem>}
          <MenuItem onSelect={() => { (document.querySelector('[data-testid="theme-toggle"]') as HTMLButtonElement | null)?.click(); }}>Switch light / dark</MenuItem>
        </MenuContent>
      </Menu>
      {onCode && (
        <button
          type="button"
          onClick={onCode}
          data-testid="code-btn"
          title="Browse and edit this project's generated source code"
          className="flex h-[30px] items-center gap-1.5 rounded-[7px] border border-[var(--c-indigo-4)] bg-[var(--c-indigo-1)] px-3 text-[12px] font-semibold text-[var(--c-indigo-10)] shadow-[0_0_0_1px_rgba(169,135,230,.08)] transition-colors hover:border-[var(--c-indigo-5)] hover:bg-[var(--c-indigo-2)] hover:text-white"
        ><Code2 size={14} strokeWidth={1.5} />Code</button>
      )}
      {onAgent && (
        <button
          type="button"
          data-testid="agent-toggle"
          onClick={onAgent}
          aria-pressed={agentOpen}
          title={agentOpen ? "Close the agent pane" : "Open the agent pane: ask for a change in words"}
          className={`flex h-[28px] items-center gap-1.5 rounded-[7px] border px-2.5 text-[12px] font-medium ${agentOpen ? "border-[#3a3a3a] bg-[var(--c-neutral-15)] text-white" : "border-[#2c2c2c] bg-transparent text-[var(--c-neutral-43)] hover:bg-[var(--c-neutral-11)] hover:text-white"}`}
        >
          <Sparkles size={14} strokeWidth={1.5} />
          Agent
        </button>
      )}
      <button
        type="button"
        onClick={onExport}
        data-testid="export-btn"
        className="flex h-[28px] items-center rounded-[7px] bg-[var(--accent)] px-3 text-[12px] font-semibold text-white hover:brightness-110"
      >Export</button>
    </div>
  );

  return (
    <>
      <Slot id="frame-title" fallback={(k) => <header className="flex flex-none items-center gap-3 border-b border-[color:var(--border)] bg-[var(--bg-app)] px-3" style={{ height: "var(--h-header)" }}>{k}</header>}>
        {left}
      </Slot>
      <Slot id="frame-center" fallback={() => <>{centre}</>}>{centre}</Slot>
      <Slot id="frame-actions" fallback={(k) => <>{k}</>}>{right}</Slot>
    </>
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
    <nav aria-label="Workspace" className="flex w-[var(--rail-w)] min-w-[var(--rail-w)] flex-col border-e border-[color:var(--bg-4)] bg-[var(--bg-canvas)] px-2 py-3 transition-[width] duration-[var(--motion-hover)]">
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
                {active === icon && <span className="absolute start-0 top-[10px] bottom-[10px] w-[2px] rounded-full bg-[var(--text-primary)]" />}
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
  folderName,
  onLinkFolder,
  linkingFolder,
  linkError,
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
  /** The folder this project is linked to, by the name a person knows it by, or null when it is not linked. */
  folderName?: string | null;
  onLinkFolder?: () => void;
  linkingFolder?: boolean;
  linkError?: string | null;
}) {
  return (
    <Slot id="frame-status" fallback={(k) => <footer className="flex h-11 flex-none items-center gap-3 border-t border-[color:var(--line-2)] bg-[var(--bg-1)] px-3">{k}</footer>}>
    <div className="flex min-w-0 flex-1 items-center gap-3">
      {/* Status bar: what state this document is in, always visible, never a guess. */}
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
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
            <span className={`absolute top-[1px] h-[8px] w-[8px] rounded-full bg-[var(--text-primary)] ${autosave ? "start-[9px]" : "start-[1px]"}`} />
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
        {onLinkFolder && (
          <button
            onClick={onLinkFolder}
            disabled={linkingFolder}
            data-testid="link-folder-btn"
            data-linked={folderName ? "true" : "false"}
            title={folderName
              ? `Linked to ${folderName}. Design edits write back to that folder. Click to link a different one.`
              : "Link this project to a folder on your computer, so edits write back to its own files"}
            className={`flex h-[20px] max-w-[190px] items-center gap-1.5 rounded-[5px] border px-2 text-[11px] ${folderName ? "border-[color:var(--accent)] bg-[var(--bg-3)] text-[color:var(--fg-2)]" : "border-[var(--c-neutral-15)] bg-[var(--c-neutral-4)] text-[var(--c-neutral-38)]"} hover:text-white disabled:cursor-wait disabled:opacity-60`}
          >
            <FolderOpen size={13} />
            <span className="truncate">{linkingFolder ? "Linking..." : folderName ?? "Link folder"}</span>
          </button>
        )}
        {linkError && <span role="alert" data-testid="link-folder-error" className="max-w-[220px] truncate text-[11px] text-[color:var(--danger)]" title={linkError}>{linkError}</span>}
        <button
          onClick={onVersions}
          className="flex h-[20px] items-center gap-1.5 rounded-[5px] border border-[var(--c-neutral-15)] bg-[var(--c-neutral-4)] px-2 text-[11px] text-[var(--c-neutral-38)] hover:text-white"
        >
          <Icon name="layers" size={14} />
          Versions
        </button>
        <button
          onClick={onPreview}
          data-testid="preview-btn"
          className="flex h-[20px] items-center gap-1.5 rounded-[5px] border border-[var(--c-neutral-15)] bg-[var(--c-neutral-4)] px-2 text-[11px] text-[var(--c-neutral-38)] hover:text-white"
        >
          <Icon name="preview" size={14} />
          Preview
        </button>
        <button
          onClick={onSave}
          data-testid="save-btn"
          title="Save this project now (Ctrl+S)"
          className={`flex h-[20px] items-center gap-1.5 rounded-[5px] border px-2 text-[11px] ${!dirty && saveState === "saved" ? "border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]" : "border-[color:var(--accent)] bg-[var(--accent)] font-semibold text-[color:var(--text-primary)] hover:bg-[var(--accent-hover)]"}`}
        >
          <Icon name={saveState === "saving" ? "save" : saveState === "failed" ? "save" : dirty ? "save" : "check"} size={14} />
          {saveState === "saving" ? "Saving..." : saveState === "failed" ? "Retry save" : dirty ? "Save changes" : "Saved"}
        </button>
      </div>
    </div>
    </Slot>
  );
}
