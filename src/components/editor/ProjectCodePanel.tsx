"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { ArrowLeft, ChevronDown, ChevronRight, Download, FileCode2, Folder, FolderOpen, RotateCcw, X } from "lucide-react";
import type { ForgeProject } from "@/lib/ast/types";
import type { CodeFileIssue } from "@/lib/codegen/code-files";
import type { SaveState, SaveWhere } from "@/lib/persist";
import { getExportFiles } from "@/lib/codegen/export-cache";
import { syncCodeEditsToCanvasByFile } from "@/lib/codegen/code-to-canvas";
import { applyCodeOverrides, isSafeProjectFilePath, readCodeOverrides, writeCodeOverrides } from "@/lib/codegen/code-overrides";
import { downloadProjectZip } from "@/lib/codegen/download-zip";

function unifiedExcerpt(before: string, after: string): string[] {
  const a = before.split("\n");
  const b = after.split("\n");
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < a.length - prefix && suffix < b.length - prefix && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]) suffix++;
  if (prefix === a.length && prefix === b.length) return ["No changes in this file."];
  const start = Math.max(0, prefix - 3);
  const oldEnd = a.length - suffix;
  const newEnd = b.length - suffix;
  const end = Math.min(a.length, oldEnd + 3);
  const rows = [
    ...a.slice(start, prefix).map((line) => `  ${line}`),
    ...a.slice(prefix, oldEnd).map((line) => `- ${line}`),
    ...b.slice(prefix, newEnd).map((line) => `+ ${line}`),
    ...a.slice(oldEnd, end).map((line) => `  ${line}`),
  ];
  return rows.length > 180 ? [...rows.slice(0, 177), "… diff excerpt shortened …"] : rows;
}

type CodeFileTreeNode =
  | { kind: "folder"; name: string; path: string; children: CodeFileTreeNode[] }
  | { kind: "file"; name: string; path: string }
  | { kind: "issue"; name: string; path: string; issue: CodeFileIssue };

function buildCodeFileTree(paths: string[], issues: Record<string, CodeFileIssue> = {}): CodeFileTreeNode[] {
  const root: { children: CodeFileTreeNode[] } = { children: [] };
  for (const path of paths) {
    const parts = path.split("/");
    let current = root.children;
    let directory = "";
    for (let index = 0; index < parts.length; index++) {
      const name = parts[index]!;
      directory = directory ? `${directory}/${name}` : name;
      if (index === parts.length - 1) {
        if (!current.some((node) => node.path === directory)) current.push({ kind: "file", name, path: directory });
      } else {
        let folder = current.find((node): node is Extract<CodeFileTreeNode, { kind: "folder" }> => node.kind === "folder" && node.path === directory);
        if (!folder) {
          folder = { kind: "folder", name, path: directory, children: [] };
          current.push(folder);
        }
        current = folder.children;
      }
    }
  }
  for (const [path, issue] of Object.entries(issues)) {
    // Keep issue entries visible even when a generated path has the same name.
    if (paths.includes(path)) { /* retain a separate, non-editable issue row below */ }
    const parts = path.split("/");
    let current = root.children;
    let directory = "";
    for (let index = 0; index < parts.length; index++) {
      const name = parts[index]!;
      directory = directory ? `${directory}/${name}` : name;
      if (index === parts.length - 1) {
        current.push({ kind: "issue", name, path: directory, issue });
      } else {
        let folder = current.find((node): node is Extract<CodeFileTreeNode, { kind: "folder" }> => node.kind === "folder" && node.path === directory);
        if (!folder) { folder = { kind: "folder", name, path: directory, children: [] }; current.push(folder); }
        current = folder.children;
      }
    }
  }
  const sort = (nodes: CodeFileTreeNode[]) => {
    nodes.sort((a, b) => Number(a.kind === "file") - Number(b.kind === "file") || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
    for (const node of nodes) if (node.kind === "folder") sort(node.children);
  };
  sort(root.children);
  return root.children;
}

export function ProjectCodePanel({ projects, openProjectIds, initialProjectId, onClose, onSelectProject, onSyncProject, onUpdateCodeFiles, onNotice, saveState, savedWhere }: {
  projects: ForgeProject[];
  openProjectIds: string[];
  initialProjectId: string;
  onClose: () => void;
  onSelectProject?: (id: string) => void;
  onSyncProject: (id: string, expectedProject: ForgeProject, updatedProject: ForgeProject, changedNodes: number) => boolean;
  onUpdateCodeFiles: (id: string, codeFiles: Record<string, string>) => boolean;
  onNotice?: (message: string) => void;
  saveState: SaveState;
  savedWhere: SaveWhere | null;
}) {
  const [projectId, setProjectId] = useState(initialProjectId);
  const [activePath, setActivePath] = useState("");
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(() => new Set());
  const [ready, setReady] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{ kind: "success" | "error" | "note"; message: string } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ text: "", timer: 0 });
  const autoSyncAttempts = useRef(new Map<string, string>());
  const project = projects.find((entry) => entry.id === projectId) ?? projects[0];
  const generatedFiles = useMemo(() => project ? getExportFiles(project) : [], [project]);
  const projectOverrides = project?.codeFiles ?? {};
  const files = useMemo(() => applyCodeOverrides(generatedFiles, projectOverrides), [generatedFiles, projectOverrides]);
  const codeFileIssues = project?.codeFileIssues ?? {};
  const fileTree = useMemo(() => buildCodeFileTree(files.map((file) => file.path), codeFileIssues), [files, codeFileIssues]);
  const editablePaths = new Set(files.map((file) => file.path));
  const issuePaths = Object.keys(codeFileIssues).filter((path) => !editablePaths.has(path));
  const totalSourcePaths = files.length + issuePaths.length;
  const current = files.find((file) => file.path === activePath) ?? files[0];
  const baseCurrent = current ? generatedFiles.find((file) => file.path === current.path) : generatedFiles[0];
  const value = current?.content ?? "";
  const generatedByPath = new Map(generatedFiles.map((file) => [file.path, file]));
  const modifiedPaths = new Set(Object.entries(projectOverrides).filter(([path, content]) => generatedByPath.get(path)?.content !== content).map(([path]) => path));
  const activeChanged = Boolean(current && modifiedPaths.has(current.path));

  function toggleFolder(path: string) {
    setCollapsedFolders((previous) => {
      const next = new Set(previous);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  const issueReasons: Record<CodeFileIssue, string> = { binary: "Binary file; its contents are not editable as text.", "invalid-utf8": "File contents are not valid UTF-8 text.", unreadable: "The file could not be read during import.", "file-too-large": "File exceeds the editable size limit.", "project-limit": "File was not imported because the project file limit was reached.", "unsupported-path": "Path cannot be represented safely as an editable project file." };
  const renderFileTree = (nodes: CodeFileTreeNode[], depth = 0) => nodes.map((node) => {
    if (node.kind === "folder") {
      const collapsed = collapsedFolders.has(node.path);
      return <div key={node.path} role="none">
        <button type="button" role="treeitem" tabIndex={current?.path === node.path ? 0 : -1} data-testid="code-folder" data-folder-path={node.path} aria-level={depth + 1} aria-expanded={!collapsed} aria-label={`Folder ${node.path}`} onClick={() => toggleFolder(node.path)} className="flex h-7 w-full items-center gap-1.5 rounded-[6px] pe-2 text-start text-[11px] text-[#a8a8b3] hover:bg-white/[.04] hover:text-white" style={{ paddingInlineStart: `${9 + depth * 14}px` }}>
          {collapsed ? <ChevronRight size={13} className="flex-none text-[var(--c-neutral-34)]" /> : <ChevronDown size={13} className="flex-none text-[var(--c-neutral-34)]" />}
          {collapsed ? <Folder size={14} className="flex-none text-[var(--c-indigo-7)]" /> : <FolderOpen size={14} className="flex-none text-[var(--c-indigo-7)]" />}
          <span className="min-w-0 flex-1 truncate" title={node.path}>{node.path}</span>
        </button>
        {!collapsed && <div role="group">{renderFileTree(node.children, depth + 1)}</div>}
      </div>;
    }
    const selected = current?.path === node.path;
    const changed = modifiedPaths.has(node.path);
    return <button key={`${node.kind}:${node.path}`} type="button" role="treeitem" tabIndex={selected || (!current && node.kind === "issue") ? 0 : -1} aria-level={depth + 1} aria-label={node.kind === "issue" ? `${node.path}: ${issueReasons[node.issue]}` : node.path} title={node.kind === "issue" ? `${node.path}: ${issueReasons[node.issue]}` : node.path} data-testid={node.kind === "issue" ? "code-file-issue" : "code-file"} data-file-path={node.path} data-tree-label={node.name} aria-selected={node.kind === "file" ? selected : undefined} aria-current={selected ? "page" : undefined} onClick={() => { if (node.kind === "issue") { setSyncStatus({ kind: "note", message: `${node.path}: ${issueReasons[node.issue]}` }); return; } setActivePath(node.path); setShowDiff(false); }} className={`flex h-7 w-full items-center gap-1.5 rounded-[6px] pe-2 text-start font-mono text-[10.5px] ${selected ? "bg-[#292435] text-[#f2edff]" : "text-[#a5a5b0] hover:bg-white/[.04] hover:text-white"}`} style={{ paddingInlineStart: `${24 + depth * 14}px` }}>
      <FileCode2 size={13} className={`flex-none ${node.kind === "issue" ? "text-[#d7a65b]" : "text-[#777487]"}`} />
      <span className="min-w-0 flex-1 truncate">{node.path}{node.kind === "issue" ? ` · ${issueReasons[node.issue]}` : ""}</span>
      {changed && <span className="h-1.5 w-1.5 flex-none rounded-full bg-[#e8b653]" aria-label="Modified" />}
    </button>;
  });

  function syncProjectChanges(reportOnCanvas = false): boolean {
    if (!project || !modifiedPaths.size) return true;
    if (!ready) {
      setSyncStatus({ kind: "error", message: "Saved code edits are still loading. Wait a moment and try again." });
      return false;
    }
    const result = syncCodeEditsToCanvasByFile(project, projectOverrides);
    if (!result.syncedPaths.length) {
      const details = result.retainedPaths.length
        ? ` ${result.retainedPaths.length} file${result.retainedPaths.length === 1 ? " remains" : "s remain"} saved in Code with this project and included in its ZIP.`
        : "";
      const reason = result.retainedPaths[0] ? result.reasons[result.retainedPaths[0]] : "";
      setSyncStatus({ kind: "note", message: `No supported visual changes were applied.${details} These edits are not shown in Design.${reason ? ` ${reason}` : ""}` });
      if (reportOnCanvas && result.retainedPaths.length) onNotice?.("Some edits remain in Code and the project ZIP; they are not shown in Design.");
      return true;
    }

    const byPath = { ...projectOverrides };
    for (const path of result.syncedPaths) if (!result.preservedPaths.includes(path)) delete byPath[path];
    const updatedProject = { ...result.project, codeFiles: byPath };
    if (!onSyncProject(project.id, project, updatedProject, result.changedNodes)) {
      setSyncStatus({ kind: "error", message: "This project changed while the Code panel was open. Reopen the current project before syncing; its saved files were left untouched." });
      return false;
    }

    const retained = result.retainedPaths.length;
    const preserved = result.preservedPaths.length;
    const preservedMessage = preserved ? ` The complete source${preserved === 1 ? " file" : " files"} (including comments) remains saved with the project and in its ZIP.` : "";
    const retainedMessage = retained ? ` ${retained} other file${retained === 1 ? " remains" : "s remain"} saved in Code with this project and included in its ZIP; those changes are not shown in Design.` : "";
    setSyncStatus({ kind: retained ? "note" : "success", message: `${result.changedNodes} block${result.changedNodes === 1 ? "" : "s"} updated in Design. Save and Undo work as usual.${preservedMessage}${retainedMessage}` });
    if (reportOnCanvas && (retained || preserved)) onNotice?.(`${result.changedNodes} block${result.changedNodes === 1 ? "" : "s"} updated. The complete source file remains saved in Code.${retained ? " Other file edits remain Code-only." : ""}`);
    return true;
  }

  useEffect(() => {
    if (!ready || !project || !modifiedPaths.size) return;
    const prefix = `${project.id}\0`;
    for (const key of autoSyncAttempts.current.keys()) {
      if (key.startsWith(prefix) && !modifiedPaths.has(key.slice(prefix.length))) autoSyncAttempts.current.delete(key);
    }
    const pending = [...modifiedPaths].filter((path) => autoSyncAttempts.current.get(`${prefix}${path}`) !== projectOverrides[path]);
    if (!pending.length) return;
    const snapshot = pending.map((path) => [path, projectOverrides[path]] as const);
    const timer = window.setTimeout(() => {
      for (const [path, content] of snapshot) autoSyncAttempts.current.set(`${prefix}${path}`, content);
      syncProjectChanges();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [ready, project?.id, projectOverrides, modifiedPaths.size]);

  function requestClose() {
    if (modifiedPaths.size && !syncProjectChanges(true)) return;
    onClose();
  }

  function closeWithoutSync() {
    onClose();
  }

  const closeDialogRef = useRef<() => void>(() => {});
  closeDialogRef.current = requestClose;

  function selectCodeProject(id: string) {
    if (id === project?.id) return;
    if (modifiedPaths.size && !syncProjectChanges()) return;
    setSyncStatus(null);
    setProjectId(id);
    setActivePath("");
    setShowDiff(false);
    onSelectProject?.(id);
  }

  useEffect(() => {
    const legacy = readCodeOverrides();
    for (const entry of projects) {
      const oldFiles = legacy[entry.id];
      if (!oldFiles) continue;
      const merged = { ...oldFiles, ...(entry.codeFiles ?? {}) };
      const same = entry.codeFiles && Object.keys(merged).length === Object.keys(entry.codeFiles).length
        && Object.entries(merged).every(([path, content]) => entry.codeFiles?.[path] === content);
      if (!same) onUpdateCodeFiles(entry.id, merged);
    }
    setReady(true);
    // One-time migration of legacy browser-only edits into each project's saved source files.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!ready || saveState !== "saved" || (savedWhere !== "server" && savedWhere !== "file")) return;
    const legacy = readCodeOverrides();
    let changed = false;
    for (const entry of projects) {
      if (legacy[entry.id] && entry.codeFiles !== undefined) {
        delete legacy[entry.id];
        changed = true;
      }
    }
    if (changed) writeCodeOverrides(legacy);
  }, [projects, ready, saveState, savedWhere]);
  useEffect(() => {
    setProjectId(initialProjectId);
    setActivePath("");
    setShowDiff(false);
  }, [initialProjectId]);
  useEffect(() => {
    if (files.length && !files.some((file) => file.path === activePath)) setActivePath(files[0]!.path);
  }, [files, activePath]);
  useEffect(() => {
    if (!activePath.includes("/")) return;
    const folders: string[] = [];
    const parts = activePath.split("/");
    for (let index = 1; index < parts.length; index++) folders.push(parts.slice(0, index).join("/"));
    setCollapsedFolders((previous) => {
      if (!folders.some((path) => previous.has(path))) return previous;
      const next = new Set(previous);
      folders.forEach((path) => next.delete(path));
      return next;
    });
  }, [activePath]);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const getTabStops = () => Array.from(dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? []).filter((element) => element.offsetParent !== null);
    const firstTreeItem = dialog?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]');
    (firstTreeItem ?? getTabStops()[0] ?? dialog)?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { closeDialogRef.current(); return; }
      if (event.key !== "Tab") return;
      const stops = getTabStops();
      if (!stops.length) { event.preventDefault(); dialog?.focus(); return; }
      const first = stops[0]!;
      const last = stops[stops.length - 1]!;
      if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  function updateFile(nextText: string) {
    if (!project || !current) return;
    const next = { ...projectOverrides };
    if (baseCurrent && nextText === baseCurrent.content) delete next[current.path];
    else next[current.path] = nextText;
    if (!onUpdateCodeFiles(project.id, next)) {
      setSyncStatus({ kind: "error", message: "This project changed while the file was being edited. Reopen its Code panel and try again." });
      return;
    }
    setShowDiff(false);
    setSyncStatus(null);
  }

  function createFile() {
    if (!project) return;
    const filePath = window.prompt("New project source file path (for example: components/Custom.tsx)", "components/Custom.tsx")?.trim();
    if (!filePath) return;
    if (!isSafeProjectFilePath(filePath)) {
      setSyncStatus({ kind: "error", message: "Use a project-relative file path; absolute paths, traversal, and unsupported path characters are not allowed." });
      return;
    }
    if (files.some((file) => file.path === filePath)) {
      setActivePath(filePath);
      setSyncStatus({ kind: "note", message: "That file already exists; it is open for editing." });
      return;
    }
    const next = { ...projectOverrides, [filePath]: "" };
    if (!onUpdateCodeFiles(project.id, next)) {
      setSyncStatus({ kind: "error", message: "This project changed before the new file could be saved. Reopen its Code panel and try again." });
      return;
    }
    setActivePath(filePath);
    setShowDiff(false);
    setSyncStatus(null);
  }

  function resetCurrentFile() {
    if (!project || !current) return;
    if (!window.confirm(`Reset ${current.path} to generated contents? This will discard your edits to this file.`)) return;
    const next = { ...projectOverrides };
    delete next[current.path];
    if (!onUpdateCodeFiles(project.id, next)) {
      setSyncStatus({ kind: "error", message: "This project changed before the file could be reset. Reopen its Code panel and try again." });
      return;
    }
    setShowDiff(false);
    setSyncStatus(null);
  }

  async function downloadEditedProject() {
    if (!project) return;
    setDownloading(true);
    try { await downloadProjectZip(project, files); }
    finally { setDownloading(false); }
  }

  function resetProject() {
    if (!project) return;
    if (!window.confirm(`Reset all ${modifiedPaths.size} edited file(s) in ${project.name}? This permanently removes these saved code edits.`)) return;
    if (!onUpdateCodeFiles(project.id, {})) {
      setSyncStatus({ kind: "error", message: "This project changed before its source edits could be reset. Reopen its Code panel and try again." });
      return;
    }
    setShowDiff(false);
    setSyncStatus(null);
  }

  const theme = project?.theme;
  const canHighlight = Boolean(current && /\.(?:[cm]?[jt]sx?|json)$/i.test(current.path));
  const saveLabel = !ready ? "Loading saved project files…"
    : saveState === "saving" ? savedWhere === "file" ? "Saving project file…" : "Saving project to server…"
      : saveState === "failed" ? "Not saved · retry from the editor"
        : saveState === "idle" ? "Project changed · auto-save pending"
          : savedWhere === "server" ? "Saved with this project on the server"
            : savedWhere === "file" ? "Saved with this project file"
              : savedWhere === "cache" ? "Saved only in this browser cache"
                : "Save the project to keep changes";

  return (
    <div ref={dialogRef} tabIndex={-1} className="fixed inset-0 z-[110] flex min-w-0 flex-col overflow-hidden bg-[var(--c-blue-5)] text-[var(--c-blue-12)]" role="dialog" aria-modal="true" aria-label="Project code" data-testid="project-code-panel">
      <div className="flex h-full min-w-0 flex-col overflow-hidden bg-[var(--c-blue-6)] text-[var(--c-blue-12)]">
        <header className="flex min-h-[58px] flex-none flex-wrap items-center gap-3 border-b border-[var(--c-neutral-21)] px-4 py-2.5 sm:px-5">
          <div role="group" aria-label="Project editing mode" className="flex h-9 flex-none items-center gap-1 rounded-[9px] border border-[#34313e] bg-[var(--c-blue-9)] p-1">
            <button type="button" onClick={requestClose} data-testid="code-switch-design" aria-label="Switch to Design view" className="flex h-7 items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] font-medium text-[#b7b3c2] transition hover:bg-white/[.06] hover:text-white"><ArrowLeft size={14} />Design</button>
            <span aria-current="page" data-testid="code-mode-active" className="flex h-7 items-center gap-1.5 rounded-[6px] border border-[var(--c-indigo-3)] bg-[#292238] px-2.5 text-[12px] font-semibold text-[#e2d6ff]"><FileCode2 size={14} />Code</span>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] border border-[#373442] bg-[var(--c-indigo-0)] text-[#c4a5ff]"><FileCode2 size={17} /></span>
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold">Project source</h2>
            <p className="text-[11.5px] text-[var(--c-neutral-36)]">Full project file tree and editable source. Supported visual edits sync to Design automatically; other code stays saved with this project.</p>
          </div>
          <label className="ms-auto flex items-center gap-2 text-[11.5px] text-[var(--c-neutral-36)]">
            <span>Project</span>
            <select aria-label="Choose project" title={project?.name} data-testid="code-project-select" value={project?.id ?? ""} onChange={(event) => selectCodeProject(event.target.value)} className="h-8 w-[360px] min-w-[220px] max-w-[36vw] rounded-[8px] border border-[var(--c-neutral-24)] bg-[#191920] px-2.5 text-[12px] text-[#efeff4] outline-none focus:border-[#9672eb]">
              {projects.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}{openProjectIds.includes(entry.id) ? " · On canvas" : ""}</option>)}
            </select>
          </label>
          {project && <button type="button" onClick={createFile} data-testid="code-add-file" className="flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--c-neutral-24)] px-3 text-[12px] font-medium text-[#c9c6d2] transition hover:bg-white/[.05]">New file</button>}
          {modifiedPaths.size > 0 && <button type="button" onClick={() => syncProjectChanges()} data-testid="code-sync-to-canvas" className="flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--c-indigo-3)] bg-[var(--c-indigo-0)] px-3 text-[12px] font-medium text-[#d2c1ff] transition hover:bg-[#2a2140]">Sync supported changes</button>}
          <button type="button" onClick={() => void downloadEditedProject()} disabled={!project || downloading} data-testid="code-download" className="flex h-8 items-center gap-1.5 rounded-[8px] bg-[var(--c-indigo-6)] px-3 text-[12px] font-semibold text-white transition hover:bg-[var(--c-indigo-8)] disabled:opacity-50"><Download size={14} />{downloading ? "Preparing…" : "Download project"}</button>
          <button type="button" onClick={requestClose} aria-label="Close code" className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[#9a9aa7] hover:bg-[var(--c-neutral-21)] hover:text-white"><X size={16} /></button>
        </header>

        {project ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-[38px] flex-none flex-wrap items-center gap-2 border-b border-[var(--c-neutral-16)] bg-[var(--c-blue-7)] px-4 py-1.5 text-[11px] text-[#9696a4]">
              <span className="font-medium text-[#d7d7e1]">{project.name}</span>
              {openProjectIds.includes(project.id) && <span className="rounded-full border border-[var(--c-neutral-23)] px-2 py-0.5 text-[10px] text-[#9c9ca9]">On canvas</span>}
              <span>·</span><span>{totalSourcePaths} source files{issuePaths.length ? ` · ${issuePaths.length} not editable` : ""}</span>
              {theme && <span className="ms-1 flex items-center gap-1.5" aria-label="Project colors" title="Project palette">{[theme.canvas, theme.surface, theme.text, theme.accent].map((color, index) => <span key={`${color}-${index}`} className="h-3 w-3 rounded-full border border-white/20" style={{ background: color }} />)}</span>}
              {modifiedPaths.size > 0 && <span className="rounded-full border border-[#5e4922] bg-[#2b2212] px-2 py-0.5 text-[#e6bd65]">{modifiedPaths.size} changed</span>}
              <span className="ms-auto hidden text-[#6f6f7d] md:inline">Saved with this project · supported visual edits sync to Design.</span>
              {modifiedPaths.size > 0 && <button type="button" onClick={resetProject} className="rounded-[6px] px-2 py-1 text-[#ad9acb] hover:bg-white/[0.05]">Reset all edits</button>}
            </div>
            {syncStatus && <div role={syncStatus.kind === "error" ? "alert" : "status"} data-testid="code-sync-status" className={`flex flex-none items-center gap-3 border-b px-4 py-2 text-[11.5px] ${syncStatus.kind === "error" ? "border-[#543536] bg-[#241719] text-[var(--c-red-11)]" : syncStatus.kind === "note" ? "border-[#4a4028] bg-[#211d14] text-[#ddc17d]" : "border-[#2a4936] bg-[#14221a] text-[#9dd9ad]"}`}>
              <span className="min-w-0 flex-1">{syncStatus.message}</span>
              {syncStatus.kind === "error" && <button type="button" onClick={closeWithoutSync} data-testid="code-close-without-sync" className="flex-none rounded-[6px] border border-current/30 px-2 py-1 text-[10.5px] hover:bg-white/[.05]">Close without syncing</button>}
            </div>}
            <div className="flex min-h-0 flex-1">
              <aside className="flex w-[min(300px,32vw)] flex-none flex-col border-e border-[var(--c-neutral-19)] bg-[#131319]" aria-label="Project files">
                <div className="flex h-9 flex-none items-center justify-between px-3 text-[10.5px] font-semibold uppercase tracking-[.09em] text-[var(--c-neutral-34)]"><span>Project files</span><span>{totalSourcePaths}</span></div>
                <div className="min-h-0 flex-1 overflow-auto px-1.5 pb-3" role="tree" aria-label={`${project.name} source files`} onKeyDown={(event) => {
                  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[role=treeitem]")).filter((item) => item.offsetParent !== null);
                  const active = document.activeElement as HTMLElement; const index = items.indexOf(active);
                  let target: HTMLElement | undefined;
                  if (event.key === "ArrowDown") target = items[Math.min(items.length - 1, index + 1)];
                  else if (event.key === "ArrowUp") target = items[Math.max(0, index - 1)];
                  else if (event.key === "Home") target = items[0];
                  else if (event.key === "End") target = items[items.length - 1];
                  else if (event.key === "ArrowRight" && active.dataset.folderPath) { if (active.getAttribute("aria-expanded") === "false") active.click(); else target = items[index + 1]; }
                  else if (event.key === "ArrowLeft") { if (active.dataset.folderPath && active.getAttribute("aria-expanded") === "true") active.click(); else { const path = active.dataset.filePath ?? active.dataset.folderPath ?? ""; target = items.filter((item) => item.dataset.folderPath && path.startsWith(`${item.dataset.folderPath}/`)).at(-1); } }
                  else if (event.key === "Enter" || event.key === " ") { active.click(); event.preventDefault(); return; }
                  else if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.length === 1 && /^[\p{L}\p{N}._-]$/u.test(event.key)) {
                    typeahead.current.text = window.performance.now() - typeahead.current.timer < 700 ? typeahead.current.text + event.key.toLocaleLowerCase() : event.key.toLocaleLowerCase();
                    typeahead.current.timer = window.performance.now();
                    const query = typeahead.current.text;
                    target = [...items.slice(index + 1), ...items.slice(0, index + 1)].find((item) => (item.dataset.treeLabel ?? "").toLocaleLowerCase().startsWith(query));
                  }
                  if (target) { event.preventDefault(); target.focus(); }
                  }} >
                  {renderFileTree(fileTree)}
                </div>
              </aside>
              <main className="flex min-w-0 flex-1 flex-col bg-[var(--c-blue-5)]">
                <div className="flex min-h-[40px] flex-none flex-wrap items-center gap-2 border-b border-[var(--c-neutral-17)] px-3 py-1.5">
                  <span data-testid="code-current-path" className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-[#d4d4de]">{current?.path ?? "No generated files"}</span>
                  <span data-testid="code-line-count" className="text-[10.5px] text-[#747482]">{current ? `${value.split("\n").length.toLocaleString()} lines` : ""}</span>
                  {activeChanged && <span className="rounded border border-[#514222] px-1.5 py-0.5 text-[10px] text-[#dfb65d]">Modified</span>}
                  {activeChanged && <button type="button" onClick={() => setShowDiff((open) => !open)} className="rounded-[6px] border border-[var(--c-neutral-23)] px-2 py-1 text-[10.5px] text-[#c4bfd0] hover:bg-white/[.05]">{showDiff ? "Edit code" : "View changes"}</button>}
                  {activeChanged && <button type="button" aria-label={baseCurrent ? "Reset this file" : "Remove custom file"} title={baseCurrent ? "Reset this file to generated code" : "Remove this custom project file"} onClick={resetCurrentFile} className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[#90909e] hover:bg-white/[.06] hover:text-white"><RotateCcw size={13} /></button>}
                </div>
                <div className="min-h-0 flex-1 overflow-hidden">
                  {current ? showDiff ? (
                    <div className="h-full overflow-auto p-3 font-mono text-[11px] leading-[1.65]" data-testid="code-diff">
                      {unifiedExcerpt(baseCurrent?.content ?? "", value).map((line, index) => <div key={`${index}-${line}`} className={`whitespace-pre-wrap break-all ${line.startsWith("+") ? "bg-[#123021] text-[#8fe0a8]" : line.startsWith("-") ? "bg-[#341a1d] text-[#f09aa1]" : "text-[#9696a2]"}`}>{line || " "}</div>)}
                    </div>
                  ) : (
                    <CodeMirror value={value} height="100%" theme="dark" basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true, highlightSelectionMatches: true }} extensions={canHighlight ? [javascript({ jsx: true, typescript: /\.(?:ts|tsx)$/i.test(current.path) })] : []} onChange={updateFile} className="h-full text-[12px] [&_.cm-editor]:h-full [&_.cm-gutters]:border-e-[var(--c-neutral-19)] [&_.cm-gutters]:bg-[var(--c-blue-6)] [&_.cm-scroller]:font-mono [&_.cm-content]:font-mono" />
                  ) : <div className="flex h-full items-center justify-center text-[12px] text-[var(--c-neutral-34)]">This project has no generated source files.</div>}
                </div>
                <footer className="flex min-h-[32px] flex-none items-center justify-between border-t border-[var(--c-neutral-17)] px-3 text-[10.5px] text-[#71717e]">
                  <span>{saveLabel}</span>
                  <span>{current?.language?.toUpperCase() ?? ""}{activeChanged ? " · Included in this project ZIP" : " · Generated from the visual project"}</span>
                </footer>
              </main>
            </div>
          </div>
        ) : <div className="flex flex-1 items-center justify-center text-sm text-[#8b8b97]">Create a project to view its code.</div>}
      </div>
    </div>
  );
}
