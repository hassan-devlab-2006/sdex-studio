"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { projectsKey } from "@/lib/session";
import { loadProjects, saveProjects, saveVersion as persistVersion, loadVersions, sessionId, sessionMeta, serverRev, type SaveState, type SaveWhere } from "@/lib/persist";
import { NO_PROJECT, dedupeProjectIds, newProjectId } from "@/lib/projects";
import type { Device, ForgeNode, ForgeProject, Selection } from "@/lib/ast/types";
import { uid } from "@/lib/ast/types";
import { groupNodes, isGroupNode, ungroupNode } from "@/lib/ast/group";
import { TEMPLATE_CATALOG } from "@/lib/ast/templates/catalog";
import { loadTemplateBuild } from "@/lib/ast/templates/loaders";
import { getExportFiles } from "@/lib/codegen/export-cache";
import { rebaseDesignTextOverrides } from "@/lib/codegen/design-override-text";
import { MAX_CODE_BYTES_PER_SESSION, sanitizeProjectCodeFiles, sanitizeProjectCodeIssues, type CodeFileIssue } from "@/lib/codegen/code-files";
import { readCodeOverrides } from "@/lib/codegen/code-overrides";
import { closeOpenProject, MAX_OPEN_PROJECTS, promoteOpenProject, restoreOpenProjects } from "@/lib/editor/openProjects";
import {
  canContain,
  cloneWithNewIds,
  findNode,
  findParent,
  isDescendant,
  flatten,
  insertAfter,
  insertBefore,
  insertChild,
  siblingIndex,
  moveSibling,
  moveNode,
  moveNodes,
  removeNode,
  updateNode,
  recolorAll,
  collectColors,
  replaceTextAll,
} from "@/lib/ast/ops";
import { buildPreset } from "@/lib/ast/library";
import { FORGE_BUILD } from "@/lib/build";
import { DEFAULT_THEME, adoptPart, retokenProject, themeOf, type ForgeTheme } from "@/lib/ast/theme";
import { lookOf } from "@/lib/ast/look";
import { editSelection } from "@/lib/editor/mutations";
import { carriedLine, combineReports, planSwap, swapInTree, reportLine, type SwapReport } from "@/lib/ast/swap";
import { MigrationReport } from "./MigrationReport";
import type { MigrationSide } from "@/lib/editor/migration";
import { ControlsPanel } from "./ControlsPanel";
import { AgentChat } from "./AgentChat";
import { useCrew } from "./AgentCrew";
import { EditorApiProvider, GhostSlot, QuickEditSlot, RightPanelSlot, SelectionActionsSlot, type EditorApi } from "./SelectionSlots";
import { selectionStore } from "@/lib/editor/selectionStore";
import { Canvas } from "./Canvas";
import { readProfile } from "@/lib/profile";
import { ImportDialog } from "./ImportDialog";
import { PropertiesPanel } from "./PropertiesPanel";
const ExportDialog = dynamic(() => import("./ExportDialog").then((m) => m.ExportDialog), { ssr: false });
const ProjectCodePanel = dynamic(() => import("./ProjectCodePanel").then((m) => m.ProjectCodePanel), { ssr: false });
/**
 * How long after one of our own writes a folder change is still treated as ours. The watcher is
 * debounced and the filesystem is not instantaneous, so the event lands a moment after the write.
 */
const SELF_WRITE_GRACE_MS = 2500;

const ProjectRuntimePreview = dynamic(() => import("./ProjectRuntimePreview").then((m) => m.ProjectRuntimePreview), { ssr: false });
import { Library } from "./Library";
import { sanitizeProject } from "@/lib/ast/validate";
import { ProjectsPanel } from "./ProjectsPanel";
import { VersionsPanel, type ForgeVersion } from "./VersionsPanel";
import { BottomBar, TopBar } from "./Chrome";
import { downloadProjectZip } from "@/lib/codegen/download-zip";
import { Icon } from "./Icon";
import { QuickEdit } from "./QuickEdit";
import { SelectionBar } from "./SelectionBar";
import { SelectionActionBar } from "./SelectionActionBar";
import { MobileBar } from "./MobileBar";
import { RightRail } from "./RightRail";
import { Toaster, TooltipProvider } from "../ui/primitives";
import { loadTrash, saveTrash, type TrashItem } from "@/lib/trashStore";
const AgentsScreen = dynamic(() => import("./Screens").then((m) => m.AgentsScreen), { ssr: false });
const SettingsScreen = dynamic(() => import("./Screens").then((m) => m.SettingsScreen), { ssr: false });
const PricingScreen = dynamic(() => import("./Pricing").then((m) => m.PricingScreen), { ssr: false });
import { PhoneGate, usePhoneGate } from "./PhoneGate";
import { HomeScreen, type StartItem } from "./HomeScreen";
import { GuidePanel, NoticeGate, SettingsPanel } from "./Transparency";
import { LiveAgentBadge } from "./LiveAgentBadge";
import { AgentGhostCursor } from "./AgentGhostCursor";
import { BlockOverlay } from "./BlockOverlay";
import { GhostHandTour } from "./GhostHandTour";
import { AgentActivityDrawer } from "./AgentActivityDrawer";
import { reorderArray } from "@/lib/editor/keyboardReorder";
import { useDirection } from "@/lib/editor/direction";
import { useLiveFactory } from "@/lib/editor/liveHandlers";
import { migrateProject } from "@/lib/ast/order";
import { emptyLog, record, redo as redoLog, undo as undoLog, type UndoLog } from "@/lib/editor/undoLog";
import { demoSeeded, markDemoSeeded, seedDemoProjects } from "@/lib/editor/firstRun";
import { stampImported } from "@/lib/editor/styleIsolation";
import { composedTarget, findNodeElement } from "@/lib/editor/domLookup";
import { settleApproval, subscribeApproval, type ApprovalRequest } from "@/lib/agent/approval";
import { PermissionPromptCard } from "./PermissionPromptCard";
import { countRender, perfOn } from "@/lib/editor/renderCount";
import { PerfOverlay } from "./PerfOverlay";
import { GHOST_STEP_EVENT, type GhostStep } from "@/lib/agent/ghostCursorState";
import { useAgentGhost } from "@/lib/agent/useAgentGhost";
import { CrewBar } from "./AgentCrew";
import { AgentSync } from "./ApiConnect";
import { PreviewFrame, type PreviewHandlers } from "./Preview";
import { applyLinkedEdit, bindFolder, validateRestore } from "@/lib/linked/client";
import { planLinkedUndo } from "@/lib/linked/undo";
import type { LinkedWrite } from "@/lib/editor/undoLog";
import { resolveClick } from "@/lib/linked/click";
import type { NodeClickResult } from "./ProjectRuntimePreview";
import { folderBridge, folderLabel, type FolderChangeEvent } from "@/lib/linked/bridge";
import { decideFolderChange } from "@/lib/linked/watch";
import type { IdMap } from "@/lib/linked/ids";
import { dragStore } from "@/lib/editor/dragStore";
import { editStore } from "@/lib/editor/editStore";


function findByLabel(root: ForgeNode, label: string): ForgeNode | null {
  if (root.name === label) return root;
  for (const child of root.children) {
    const found = findByLabel(child, label);
    if (found) return found;
  }
  return null;
}

/** A selected parent carries its selected descendants with it; never carry those descendants twice. */
function topLevelTransferNodes(ast: ForgeNode, ids: string[]): ForgeNode[] {
  const selected = new Set(ids.filter((id) => findNode(ast, id)?.type !== "Page"));
  if (!selected.size) return [];
  const hasSelectedAncestor = (nodeId: string) => {
    let parent = findParent(ast, nodeId);
    while (parent) {
      if (selected.has(parent.id)) return true;
      parent = findParent(ast, parent.id);
    }
    return false;
  };
  return flatten(ast).map(({ node }) => node).filter((node) => selected.has(node.id) && !hasSelectedAncestor(node.id));
}

function transferPlacement(target: ForgeNode, place: "before" | "inside" | "after"): string {
  if (target.type === "Page") return "at the end of the destination page";
  if (place === "before") return `above ${target.name}`;
  if (place === "after" || !canContain(target.type)) return `below ${target.name}`;
  return `inside ${target.name}`;
}

function blankSkeleton(name: string, _n: number, existing: Iterable<string> = []): ForgeProject {
    const theme = DEFAULT_THEME;
    const page: ForgeNode = {
      id: uid("page"),
      type: "Page",
      name: "Page",
      props: {},
      style: {
        width: "100%",
        minHeight: "100%",
        background: theme.canvas,
        color: theme.text,
        display: "flex",
        flexDirection: "column",
        fontFamily: theme.font,
      },
      // A new project starts empty: no starter section, no placeholder copy. The first thing the
      // person or the agent adds is the first thing in the document.
      children: [],
    };
  return { id: newProjectId(existing), name, ast: page, theme };
}

export default function Editor() {
  // A first run starts with no projects at all. The two demo projects this used to seed (a SaaS
  // dashboard and a store) were never the person's work, and every new install opened with them.
  const [projects, setProjects] = useState<ForgeProject[]>([]);
  // The tree the last commit wrote, readable before React re-renders. Two agent intents can land in
  // one turn, and the second must build on the first instead of on the tree from before it.
  const liveProjects = useRef<ForgeProject[]>(projects);
  /**
   * The document as the last commit wrote it. A handler can be older than the tree it edits - the
   * properties panel redraws when the selection changes, not when the document does - so an edit
   * reads this, never the render it was made in.
   */
  const live = () => liveProjects.current;
  /**
   * Selection is not this component's state. A click on a block is the most repeated action in the
   * editor, and while the selection lived here every click re-rendered the shell, both previews and
   * the whole layer tree - on a 2,501-node document that was about 50ms before the highlight moved
   * one row. The store holds it; the blocks, the tree rows and the right panel subscribe to it, and
   * nothing else renders. These two names stay the write path, so the rest of the editor reads the
   * same as before.
   */
  const setSelection = selectionStore.setSelection;
  const setMulti = selectionStore.setMulti;
  /** The selection as it is right now, read at call time: a handler made before a click still sees it. */
  const sel = () => selectionStore.get().selection;
  const multiNow = () => selectionStore.get().multi;
  const [home, setHome] = useState(true);
  const [openIds, setOpenIds] = useState<string[]>([]);
  const openIdsRef = useRef(openIds);
  openIdsRef.current = openIds;
  const [guideOpen, setGuideOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [agentsOpen, setAgentsOpen] = useState(false);
  useEffect(() => { const h = () => { setLibraryOpen(false); setAgentsOpen(true); }; window.addEventListener("forge-open-agents", h); return () => window.removeEventListener("forge-open-agents", h); }, []);
  const [pricingOpen, setPricingOpen] = useState(false);
  /**
   * The in-product chat. It floats over the canvas at every width and never takes space from it:
   * building by hand is the product, and the agent is an addition that must not push the page around.
   * It opens only from the Chat button.
   */
  const [chatOpen, setChatOpen] = useState(false);
  /**
   * A cross-project change waits here until its migration report is confirmed: the plans, the
   * wording, and the one commit that writes them. Nothing touches the document before that.
   */
  const [pendingMigration, setPendingMigration] = useState<null | {
    mode: "swap" | "move" | "copy";
    sides: MigrationSide[];
    expectedProjects: ForgeProject[];
    requiredOpenProjectIds: string[];
    placement?: string;
    apply: () => void;
  }>(null);
  const phone = usePhoneGate();
  // Phones get the real mobile layout (bottom bar + sheets) instead of a 1280px desktop squeezed into 390px.
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 860px)");
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const [sheet, setSheet] = useState<null | "build" | "props">(null);
  useEffect(() => { if (mobile) setDevice("desktop"); }, [mobile]);
  // The name the entry screen took, shown in the account menu instead of a placeholder.
  useEffect(() => { setUserName(readProfile()?.name ?? ""); }, []);
  // No tab until somebody asks for one: a first run opens on the parts by itself, and an explicit
  // request (Download, Templates, the chip menu) has to win over that default.
  const [homeTab, setHomeTab] = useState<"project" | "template" | undefined>(undefined);
  // The top bar's Download button opens the same template gallery in a mode that saves the picked
  // template to the device instead of starting a project from it.
  const [downloadMode, setDownloadMode] = useState(false);
  const [libOpen, setLibOpen] = useState(true);
  useEffect(() => { try { if (window.localStorage.getItem("sdex.library.open") === "0") setLibOpen(false); } catch { /* ignore */ } }, []);
  const toggleLib = () => setLibOpen((v) => { const n = !v; try { window.localStorage.setItem("sdex.library.open", n ? "1" : "0"); } catch { /* ignore */ } return n; });
  const [activeProjectId, setActiveProjectId] = useState<string>("");

  // The tool context is built once per render, but a run can create a project and then edit it in
  // the same turn, so the commit path reads the open project from a ref instead of a closure.
  const liveActiveId = useRef<string>(activeProjectId);
  const [device, setDevice] = useState<Device>("desktop");
  const [zoom, setZoom] = useState(1);
  const [exportOpen, setExportOpen] = useState(false);
  const [codeProjectId, setCodeProjectId] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [userName, setUserName] = useState("");
  const [libSection, setLibSection] = useState<"mascots" | "agents" | undefined>(undefined);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [trash, setTrash] = useState<TrashItem[]>([]);
  const [qeOpen, setQeOpen] = useState(false);
  /**
   * The open text session, if any: the one block that has a caret in it. The ref is the truth
   * (it is read inside click and key handlers that run before the next render); the state only
   * exists so the canvas knows which block to give the editor to.
   */
  const [editSession, setEditSession] = useState<{ projectId: string; nodeId: string } | null>(null);
  const sessionRef = useRef<{ projectId: string; nodeId: string; text: string } | null>(null);
  const [ghostFileRef, ghostFileSet] = [useRef<HTMLInputElement>(null), 0];
  const [ghost, setGhost] = useState<{ w: number; h: number; projectId: string; parentId: string; index: number; node: ForgeNode; left: number; top: number } | null>(null);
  // The quick editor belongs to one block: picking another closes it, the same as before.
  useEffect(() => selectionStore.subscribe(() => setQeOpen(false)), []);
  useEffect(() => { setTrash(loadTrash()); }, []);
  const toTrash = (list: ForgeProject[]) => setTrash((t) => { const n = [...list.map((project) => ({ project, deletedAt: new Date().toISOString() })), ...t.filter((x) => !list.some((p) => p.id === x.project.id))]; saveTrash(n); return n; });
  function restoreFromTrash(id: string) {
    const item = trash.find((t) => t.project.id === id); if (!item) return;
    const n = trash.filter((t) => t.project.id !== id); setTrash(n); saveTrash(n);
    const exists = projects.some((p) => p.id === id);
    const proj = exists ? { ...item.project, id: newProjectId(projects.map((p) => p.id)) } : item.project;
    commit([...projects, proj]); openProject(proj.id); flash(`${proj.name} restored`);
  }
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<ForgeVersion[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  // The id of every element in each linked folder, by project. Derived from the files, never stored in
  // them, so a click resolves to a file and a node without the person's repository carrying our ids.
  const linkedIds = useRef(new Map<string, IdMap>());
  const [linkingFolder, setLinkingFolder] = useState(false);
  // True while a write to a linked folder is in flight, so an outside change cannot race it.
  const linkedWriteInFlight = useRef(false);
  // A write of ours also arrives back as a folder change. Until this moment passes, that event is ours.
  const selfWriteUntil = useRef(0);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<"design" | "source">("design");
  const runtimePreviewStop = useRef<(() => void) | null>(null);
  const closePreview = useCallback(() => {
    runtimePreviewStop.current?.();
    setPreviewOpen(false);
  }, []);
  const [toast, setToast] = useState<string | null>(null);
  const [toastAction, setToastAction] = useState<{ label: string; onAction: () => void } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  /** Where the last successful save landed: the server record, or the browser cache. */
  const [savedWhere, setSavedWhere] = useState<SaveWhere | null>(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const savingRef = useRef(false);
  /** Autosave: on unless the person turns it off, and never while a save is already running. */
  const [autosave, setAutosave] = useState(true);
  useEffect(() => {
    try {
      if (window.localStorage.getItem("sdex.autosave") === "0") setAutosave(false);
    } catch { /* ignore */ }
  }, []);
  const toggleAutosave = () =>
    setAutosave((on) => {
      const next = !on;
      try {
        window.localStorage.setItem("sdex.autosave", next ? "1" : "0");
      } catch { /* ignore */ }
      if (next && dirtyRef.current) flash("Autosave on");
      return next;
    });
  const [fitScale, setFitScale] = useState(1);
  const [leftW, setLeftW] = useState(248);
  const [rightW, setRightW] = useState(300);
  useEffect(() => {
    try {
      const l = Number(window.localStorage.getItem("sdex.left.w"));
      const r = Number(window.localStorage.getItem("sdex.right.w"));
      if (l >= 220 && l <= 520) setLeftW(l);
      // The properties column stays the narrower of the two side panels: a stored wider value is clamped.
      if (r >= 260) setRightW(Math.min(520, Math.max(260, r)));
    } catch { /* ignore */ }
  }, []);
  const resizePanel = (side: "left" | "right") => (event: React.PointerEvent) => {
    event.preventDefault();
    const startX = event.clientX;
    const startW = side === "left" ? leftW : rightW;
    let latest = startW;
    const move = (ev: PointerEvent) => {
      const delta = side === "left" ? ev.clientX - startX : startX - ev.clientX;
      latest = Math.round(Math.min(520, Math.max(side === "left" ? 220 : 260, startW + delta)));
      if (side === "left") setLeftW(latest); else setRightW(latest);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      // Persist the width we computed, not a measured one: the panel animates its width, so a measurement lags the drag.
      try {
        window.localStorage.setItem(side === "left" ? "sdex.left.w" : "sdex.right.w", String(latest));
      } catch { /* ignore */ }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [leaveAsk, setLeaveAsk] = useState<null | "project" | "template">(null);
  /**
   * Undo is a log of what changed (lib/editor/undoLog): the subtrees an edit touched, or a whole
   * snapshot when the edit is structural. Fifty steps, the same depth as the stack it replaces, and a
   * step that cannot be applied cleanly says so instead of half-applying.
   */
  const [history, setHistory] = useState<UndoLog>(emptyLog());

  /**
   * What each project looked like when the session started: the tree object itself, not a copy of it.
   * Every edit builds a new tree (immer, or a spread), so the same object still means "not touched",
   * and the check is one pointer read per project instead of stringifying every project on every
   * keystroke. A project is listed once its tree or its name is a different object than the one it
   * opened with.
   */
  const pristine = useRef<Map<string, { ast: ForgeNode; name: string }> | null>(null);
  if (pristine.current === null) pristine.current = new Map(projects.map((p) => [p.id, { ast: p.ast, name: p.name }]));
  const visibleProjects = useMemo(() => {
    const pr = pristine.current!;
    return projects.filter((p) => {
      const base = pr.get(p.id);
      return !base || base.ast !== p.ast || base.name !== p.name;
    });
  }, [projects]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? NO_PROJECT;
  const codeOpen = codeProjectId !== null;
  useEffect(() => {
    if (!previewOpen) return;
    const hasCodeOnlyEdits = Object.keys(activeProject.codeFiles ?? readCodeOverrides()[activeProject.id] ?? {}).length > 0;
    setPreviewTab(hasCodeOnlyEdits ? "source" : "design");
  }, [previewOpen, activeProject.id, activeProject.codeFiles]);
  /** Whoever the person put in the crew is who the chat talks to; with an empty crew it is a plain agent. */
  const crew = useCrew(activeProjectId);
  /**
   * Export files are warmed only once the person has opened an export surface in this session. The
   * cache is keyed on the project object and every edit makes a new one, so warming on every edit
   * rebuilt the whole Next.js project for a dialog nobody had opened. The export still generates on
   * demand, so what the person downloads is unchanged.
   */
  const warmExport = useRef(false);
  useEffect(() => {
    if (exportOpen || codeOpen) warmExport.current = true;
  }, [exportOpen, codeOpen]);
  useEffect(() => {
    if (!warmExport.current || !activeProject) return;
    const idle = setTimeout(() => {
      const whenIdle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (whenIdle) whenIdle(() => getExportFiles(activeProject), { timeout: 1500 });
      else getExportFiles(activeProject);
    }, 350);
    return () => clearTimeout(idle);
  }, [activeProject]);
  /**
   * The agent's own cursor. A write in the chat lights the block it landed on, and the cursor is put
   * on that block's box as the canvas has it right now, so the marker points at the element the
   * person is looking at rather than at a coordinate from when the run started.
   */
  // The shell reads the way the person works; the canvas keeps the direction of its own content.
  const [dir] = useDirection();
  /**
   * The first-run tour. It teaches the one gesture the app is built on - drag a section from one site
   * into another - and it gets out of the way for good the first time somebody actually does it.
   */
  const [toured, setToured] = useState(false);
  /** True when this session opened with the two demo sites, so the tour can name them. */
  const [seeded, setSeeded] = useState(false);
  /** The agent's own step list, from the same events that move the ghost cursor. */
  const [stepsOpen, setStepsOpen] = useState(false);
  /**
   * The block that just landed. It wears the mark for half a second, which is the whole confirmation:
   * a toast would cover the thing that moved, and the person is looking at the thing that moved.
   */
  const [droppedId, setDroppedId] = useState<string | null>(null);
  const droppedTimer = useRef(0);
  const markDropped = useCallback((id: string) => {
    setDroppedId(id);
    window.clearTimeout(droppedTimer.current);
    droppedTimer.current = window.setTimeout(() => setDroppedId(null), 520);
  }, []);
  // One line, off unless ?perf=1: it is the only way to know what a keystroke costs in this app.
  countRender("Editor");
  const agentCursor = useAgentGhost();
  /**
   * The approval card. A destructive agent write asks here, in the editor, where the change would land -
   * not in the chat pane, which is a column over and easy to miss while looking at the page.
   */
  const [approval, setApproval] = useState<ApprovalRequest | null>(null);
  useEffect(() => subscribeApproval(setApproval), []);
  const [ghostAt, setGhostAt] = useState<{ x: number; y: number } | null>(null);
  const emitGhostStep = agentCursor.emitStep;
  useEffect(() => {
    const onStep = (event: Event) => emitGhostStep((event as CustomEvent<GhostStep>).detail);
    window.addEventListener(GHOST_STEP_EVENT, onStep);
    return () => window.removeEventListener(GHOST_STEP_EVENT, onStep);
  }, [emitGhostStep]);
  const cursorTarget = agentCursor.cursor.visible ? agentCursor.cursor.target : null;
  useEffect(() => {
    const nodeId = cursorTarget?.nodeId;
    if (!nodeId) {
      setGhostAt(null);
      return;
    }
    const el = findNodeElement(nodeId);
    if (!el) {
      setGhostAt(null);
      return;
    }
    const box = el.getBoundingClientRect();
    setGhostAt({ x: box.left + Math.min(28, Math.max(8, box.width / 2)), y: box.top + Math.min(24, Math.max(8, box.height / 2)) });
  }, [cursorTarget]);
  /**
   * One id-to-node index per tree, cached against the tree object itself. It is not rebuilt when
   * the selection changes, and a twenty-block selection costs twenty lookups instead of fifty
   * thousand node visits.
   */
  const indexCache = useRef<{ ast: ForgeNode; map: Map<string, ForgeNode> } | null>(null);
  function indexFor(ast: ForgeNode): Map<string, ForgeNode> {
    if (indexCache.current && indexCache.current.ast === ast) return indexCache.current.map;
    const map = new Map<string, ForgeNode>();
    const walk = (node: ForgeNode) => {
      map.set(node.id, node);
      for (const child of node.children) walk(child);
    };
    walk(ast);
    indexCache.current = { ast, map };
    return map;
  }
  const projectOf = (projectId: string | null | undefined) => (projectId ? projects.find((p) => p.id === projectId) ?? null : null);
  /** The selected block, or null. Read at call time, never captured. */
  const nodeOf = (nodeId: string | null | undefined) => {
    const project = projectOf(sel()?.projectId);
    return project && nodeId ? indexFor(project.ast).get(nodeId) ?? null : null;
  };
  /** Every selected block, anchor first, no duplicates: the properties panel shows their shared values. */
  const nodesFor = (ids: string[]) => {
    const project = projectOf(sel()?.projectId);
    if (!project) return [];
    const index = indexFor(project.ast);
    const out: ForgeNode[] = [];
    for (const id of ids) {
      const found = index.get(id);
      if (found && !out.includes(found)) out.push(found);
    }
    return out;
  };
  const selectedNodeNow = () => nodeOf(sel()?.nodeId);

  useEffect(() => {
    const stored = window.localStorage.getItem(projectsKey());
    let next = projects;
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as ForgeProject[];
        if (Array.isArray(parsed)) {
          const clean = parsed
            .filter((x) => x && typeof x.id === "string" && x.ast && typeof x.ast === "object")
            .map((x) => migrateProject(sanitizeProject({ ...x, name: String(x.name ?? "Project").slice(0, 80) })));
          if (clean.length) {
            const repaired = dedupeProjectIds(clean);
            next = repaired.projects;
            pristine.current = new Map();
            if (repaired.renamed.length) {
              // Two projects shared one id, which is exactly how a save lands on the wrong project.
              // Nothing is merged or dropped: the duplicates get ids of their own and the next save
              // writes the repaired list, so the fix survives a reload.
              setDirty(true);
              flash(`Repaired ${repaired.renamed.length} duplicate project id${repaired.renamed.length === 1 ? "" : "s"}`);
            }
          }
        }
      } catch {
        /* ignore corrupt storage */
      }
    }
    if (next !== projects) { setProjects(next); setOpenIds(next.slice(0, MAX_OPEN_PROJECTS).map((x) => x.id)); }
    // Restore the project the user was actually working on, not just the first in the list.
    let active = next[0]?.id ?? "";
    try {
      const ui = JSON.parse(window.localStorage.getItem(`${projectsKey()}.ui`) ?? "{}") as { activeProjectId?: string; openIds?: string[]; home?: boolean };
      if (ui.activeProjectId && next.some((x) => x.id === ui.activeProjectId)) active = ui.activeProjectId;
      if (Array.isArray(ui.openIds)) {
        const keep = restoreOpenProjects(ui.openIds, next.map((x) => x.id), active);
        if (keep.length) setOpenIds(keep);
      }
      if (ui.home === false && next.length) setHome(false);
    } catch { /* ignore corrupt ui state */ }
    setActiveProjectId(active);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * The server record is the truth for this session; the browser cache is only a copy of it.
   * Read it once on mount and adopt it, so the same browser on another day, or after a reload,
   * opens the work that was actually saved rather than whatever the cache last held.
   */
  /** Put a server record on screen: projects, open tabs, active project and the versions it holds. */
  function adopt(loaded: NonNullable<Awaited<ReturnType<typeof loadProjects>>>) {
    const clean = dedupeProjectIds(loaded.projects.filter((p) => p && p.ast && typeof p.ast === "object").map((p) => sanitizeProject({ ...p, name: String(p.name ?? "Project").slice(0, 80) })));
    const next = clean.projects;
    if (!next.length) return false;
    setProjects(next);
    const activeId = loaded.ui?.activeProjectId && next.some((p) => p.id === loaded.ui!.activeProjectId) ? loaded.ui!.activeProjectId : next[0].id;
    const fallback = next.slice(0, MAX_OPEN_PROJECTS).map((p) => p.id);
    setOpenIds(restoreOpenProjects(loaded.ui?.openIds?.length ? loaded.ui.openIds : fallback, next.map((p) => p.id), activeId));
    setActiveProjectId(activeId);
    if (loaded.ui && loaded.ui.home === false) setHome(false);
    setVersions(
      (loaded.versions ?? [])
        .filter((v) => (v as { ast?: unknown }).ast)
        .map((v) => ({ id: v.id, projectId: v.projectId, name: v.name, at: v.at, ast: (v as unknown as { ast: ForgeNode }).ast })),
    );
    setSavedWhere(loaded.where);
    setSaveState("saved");
    setDirty(false);
    return true;
  }

  /**
   * A record claimed by an agent can change while this tab is open. Take the newer revision so the person
   * sees what the agent did — but only while something is actually happening.
   *
   * Cost rule: at rest this costs nothing. A check runs when the person comes back to the tab, and a 2s
   * timer runs only inside a burst window opened by real input (typing, clicking, focusing) and closed
   * 60s after the last one. A hidden tab never checks and never keeps a timer.
   */
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    let burstUntil = 0;
    const BURST_MS = 60_000;
    const INTERVAL_MS = 2_000;

    const check = async () => {
      if (stop || dirtyRef.current || savingRef.current) return;
      const meta = await sessionMeta();
      if (!meta || stop || dirtyRef.current) return;
      const known = serverRev();
      if (known === null || meta.rev <= known) return;
      const loaded = await loadProjects();
      if (stop || !loaded || loaded.where !== "server" || dirtyRef.current) return;
      if (adopt(loaded)) flash("Pulled the agent's change");
    };

    const stopTimer = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    const startTimer = () => {
      if (stop || timer || document.visibilityState !== "visible") return;
      timer = setInterval(() => {
        // The burst window can expire while the timer is alive: close it and go back to zero.
        if (stop || Date.now() > burstUntil || document.visibilityState !== "visible") {
          stopTimer();
          return;
        }
        void check();
      }, INTERVAL_MS);
    };
    const onInput = () => {
      burstUntil = Date.now() + BURST_MS;
      startTimer();
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") {
        stopTimer();
        return;
      }
      // Coming back to the tab is the moment a stale view would otherwise be seen.
      void check();
      if (Date.now() < burstUntil) startTimer();
    };

    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("keydown", onInput, true);
    window.addEventListener("pointerdown", onInput, true);
    window.addEventListener("input", onInput, true);
    return () => {
      stop = true;
      stopTimer();
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("keydown", onInput, true);
      window.removeEventListener("pointerdown", onInput, true);
      window.removeEventListener("input", onInput, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let hasRecord = false;
      try {
        const loaded = await loadProjects();
        const record = loaded && (loaded.where === "server" || loaded.where === "file") ? loaded : null;
        hasRecord = record !== null;
        if (cancelled) return;
        if (record && !dirtyRef.current) adopt(record);
      } catch {
        // A server that cannot be reached is not a first run: the browser's copy is loaded already,
        // and seeding over it would be the app writing pages into somebody's workspace.
      }
      // Nothing stored and nothing on the server: a first run. Open it with two sites so the drag the
      // tour teaches has somewhere to happen. Only a first run - a workspace with work in it is left
      // alone, and the flag keeps a deliberately emptied workspace empty.
      if (cancelled || hasRecord || demoSeeded() || liveProjects.current.length) return;
      const seeded = seedDemoProjects(liveProjects.current.map((project) => project.id));
      if (!seeded) return;
      markDemoSeeded();
      // The demo sites are the state this session opened on, not unsaved work the person made.
      for (const project of seeded) pristine.current?.set(project.id, { ast: project.ast, name: project.name });
      liveProjects.current = seeded;
      setProjects(seeded);
      setOpenIds(seeded.map((project) => project.id));
      setActiveProjectId(seeded[0]!.id);
      setHome(false);
      setSeeded(true);
      markDirty();
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const autosaveTimer = useRef<number | null>(null);
  /**
   * Autosave: a change saves itself once the person stops typing, about a second later. It is off
   * while a save is in flight, and it parks after a failure until the next change (or Retry), so a
   * broken server is reported once instead of being hammered every second.
   */
  useEffect(() => {
    if (!autosave || !dirty || savingRef.current || !projects.length) return;
    if (saveState === "failed" || saveState === "saving") return;
    const t = window.setTimeout(() => {
      void saveProject(true);
    }, 1200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autosave, dirty, projects, activeProjectId, openIds, home, saveState]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  function flash(message: string, action?: { label: string; onAction: () => void }) {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    setToastAction(action ?? null);
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      setToastAction(null);
      toastTimer.current = null;
    }, action ? 6000 : 2600);
  }

  /**
   * Follow the folder when something outside the app changes it.
   *
   * The canvas is rebuilt from the files that are actually there, never patched by a guess at what the
   * change meant. If a change lands while a write of ours is in flight, the reload is held: the file on
   * disk is the newer one and the writer has already kept the previous version beside it, so both are
   * safe and the person is told rather than being shown a quiet choice between them.
   */
  useEffect(() => {
    const root = activeProject?.folderPath;
    const bridge = folderBridge();
    if (!root || !bridge?.watch || !bridge.onChanged) return;
    let stopped = false;
    const unsubscribe = bridge.onChanged((change: FolderChangeEvent) => {
      if (stopped) return;
      const project = liveProjects.current.find((entry) => entry.id === activeProjectId);
      const decision = decideFolderChange({
        root: change.root,
        boundRoot: project?.folderPath ?? null,
        writing: linkedWriteInFlight.current,
        fromApp: Date.now() < selfWriteUntil.current,
      });
      if (decision.action === "ignore") return;
      if (decision.action === "hold") {
        flash(decision.message);
        return;
      }
      void (async () => {
        const current = liveProjects.current.find((entry) => entry.id === activeProjectId);
        if (!current?.folderPath) return;
        const read = await bridge.read(current.folderPath);
        if (!read.ok || !read.files?.length) return;
        const rebound = await bindFolder(current.id, current.folderPath, read.files);
        if (!rebound.ok) {
          flash(`${folderLabel(current.folderPath)} could not be read after it changed: ${rebound.message}`);
          return;
        }
        linkedIds.current.set(current.id, rebound.ids);
        commit(liveProjects.current.map((entry) => (entry.id === current.id ? { ...current, ast: rebound.project.ast } : entry)));
        flash(`${folderLabel(current.folderPath)} changed outside the app · the canvas was re-read from the files`);
      })();
    });
    void bridge.watch(root);
    return () => {
      stopped = true;
      unsubscribe();
      void bridge.unwatch?.();
    };
  }, [activeProject?.folderPath, activeProjectId]);

  /**
   * A click in the running preview: which file and node did it land on?
   *
   * The answer comes from the id map built when the folder was read, so it names one element in one
   * file - never a nearest match. When there is no answer, the reason goes back to the preview and
   * nothing is written.
   */
  const resolvePreviewClick = useCallback((id: string | null): NodeClickResult => {
    const project = liveProjects.current.find((entry) => entry.id === activeProjectId);
    const result = resolveClick(project ? linkedIds.current.get(project.id) : undefined, id);
    if (!result.ok) return { ok: false, message: result.message };
    return { ok: true, file: result.ref.file, nodePath: result.ref.nodePath };
  }, [activeProjectId]);

  /**
   * Write one text edit back to the file the click pointed at.
   *
   * The file is read through the shell, the app says what its new text is, and the shell writes it
   * atomically - so the disk only ever changes by a whole file, and only for the file the edit touched.
   * A refusal from the transform is shown as it came: a swallowed failure would leave the canvas
   * showing a change the file does not have.
   */
  const writeLinkedEdit = useCallback(async (id: string, text: string): Promise<{ ok: boolean; message?: string }> => {
    const project = liveProjects.current.find((entry) => entry.id === activeProjectId);
    if (!project?.folderPath) return { ok: false, message: "This project is not linked to a folder, so there is no file to write." };
    const ids = linkedIds.current.get(project.id);
    if (!ids) return { ok: false, message: "Re-read the folder first: this project has no ids yet." };
    const bridge = folderBridge();
    if (!bridge) return { ok: false, message: "Writing to a folder needs the desktop app." };
    const ref = ids.get(id);
    if (!ref) return { ok: false, message: "That element is not in the linked folder any more. Re-read the folder and try again." };

    const read = await bridge.read(project.folderPath);
    if (!read.ok || !read.files?.length) return { ok: false, message: read.error ?? "The folder could not be read." };
    const current = read.files.find((file) => file.path === ref.file);
    if (!current) return { ok: false, message: `${ref.file} is not in the folder any more.` };

    linkedWriteInFlight.current = true;
    const applied = await applyLinkedEdit(ref.file, id, ref.nodePath, { kind: "text", text }, current.text);
    if (!applied.ok) {
      linkedWriteInFlight.current = false;
      return { ok: false, message: applied.message };
    }
    if (!applied.changed) {
      flash(`No change: ${ref.file} already says that`);
      return { ok: true };
    }
    const written = await bridge.write({ root: project.folderPath, path: ref.file, content: applied.source });
    if (!written.ok) {
      linkedWriteInFlight.current = false;
      return { ok: false, message: written.error ?? `${ref.file} could not be written.` };
    }

    // Read the folder again so the canvas, the ids and the file on disk are the same thing.
    const after = await bridge.read(project.folderPath);
    let updated = project;
    if (after.ok && after.files?.length) {
      const rebound = await bindFolder(project.id, project.folderPath, after.files);
      if (rebound.ok) {
        linkedIds.current.set(project.id, rebound.ids);
        updated = { ...project, ast: rebound.project.ast, folderPath: rebound.project.folderPath };
      }
    }
    linkedWriteInFlight.current = false;
    // This change is ours, and the canvas already has it: the watcher must not re-read it back at us.
    selfWriteUntil.current = Date.now() + SELF_WRITE_GRACE_MS;
    commit(
      liveProjects.current.map((entry) => (entry.id === project.id ? updated : entry)),
      { projectId: project.id, file: ref.file, before: current.text, after: applied.source },
    );
    flash(`Wrote ${ref.file}`);
    return { ok: true };
  }, [activeProjectId]);

  /**
   * Put a linked file back the way a step left it.
   *
   * This runs before the canvas moves, and the canvas only moves if it worked: a step that cannot be
   * undone on disk must not be undone on screen either, or the two disagree and the person cannot tell
   * which one is real. A file that has changed since the step is refused outright - their newer change
   * outranks our history.
   */
  const restoreLinkedFile = useCallback(async (
    linked: LinkedWrite,
    direction: "undo" | "redo",
  ): Promise<{ ok: boolean; message?: string; ast?: ForgeProject["ast"] }> => {
    const project = liveProjects.current.find((entry) => entry.id === linked.projectId);
    // A project that is no longer linked keeps exactly the old behaviour: the canvas moves, no file.
    if (!project?.folderPath) return { ok: true };
    const bridge = folderBridge();
    if (!bridge) return { ok: false, message: "Undoing this needs the desktop app, because the edit is in a file on your computer." };
    const read = await bridge.read(project.folderPath);
    if (!read.ok || !read.files?.length) return { ok: false, message: read.error ?? "The folder could not be read, so nothing was undone." };
    const current = read.files.find((file) => file.path === linked.file);
    const plan = planLinkedUndo(linked, direction, current ? current.text : null);
    if (plan.action === "none") return { ok: true };
    if (plan.action === "refuse") return { ok: false, message: plan.message };

    linkedWriteInFlight.current = true;
    try {
      const validated = await validateRestore(plan.file, plan.text);
      if (!validated.ok) return { ok: false, message: validated.message };
      const written = await bridge.write({ root: project.folderPath, path: plan.file, content: plan.text });
      if (!written.ok) return { ok: false, message: written.error ?? `${plan.file} could not be written.` };
      const after = await bridge.read(project.folderPath);
      if (!after.ok || !after.files?.length) return { ok: true };
      const rebound = await bindFolder(project.id, project.folderPath, after.files);
      if (!rebound.ok) return { ok: true };
      linkedIds.current.set(project.id, rebound.ids);
      return { ok: true, ast: rebound.project.ast };
    } finally {
      linkedWriteInFlight.current = false;
      selfWriteUntil.current = Date.now() + SELF_WRITE_GRACE_MS;
    }
  }, []);

  /**
   * Link this project to a folder on the person's computer.
   *
   * The shell picks the folder and hands over its sources; nothing here touches a filesystem handle.
   * Binding is a read: the folder's files become the canvas, and the ids that let a click find a node
   * are derived from those files in memory. Nothing is written to the folder until the person edits
   * something, and then only the file that edit touched.
   */
  async function linkFolder() {
    const bridge = folderBridge();
    if (!bridge) {
      setLinkError("Linking a folder needs the desktop app.");
      return;
    }
    setLinkingFolder(true);
    setLinkError(null);
    try {
      const picked = await bridge.pick();
      // A closed picker is not a failure: the person changed their mind and nothing should be said.
      if (!picked.ok || !picked.path) return;
      const read = await bridge.read(picked.path);
      if (!read.ok || !read.files?.length) {
        setLinkError(read.error ?? "That folder has no readable code or styles in it.");
        return;
      }
      const project = liveProjects.current.find((entry) => entry.id === activeProjectId);
      if (!project) return;
      const result = await bindFolder(project.id, picked.path, read.files);
      if (!result.ok) {
        setLinkError(result.message);
        return;
      }
      linkedIds.current.set(project.id, result.ids);
      const bound = { ...project, ast: result.project.ast, folderPath: result.project.folderPath };
      commit(liveProjects.current.map((entry) => (entry.id === project.id ? bound : entry)));
      flash(`Linked to ${folderLabel(picked.path)} · ${result.ids.size} element${result.ids.size === 1 ? "" : "s"} can be clicked back to their source`);
    } catch (error) {
      setLinkError(error instanceof Error ? error.message : "That folder could not be linked.");
    } finally {
      setLinkingFolder(false);
    }
  }

  /**
   * `linked` is the file write this step made, when the project is bound to a folder. Undo of a linked
   * edit has to put the file back too, so the step carries what that needs: the file, its text before,
   * and its text now.
   */
  function commit(next: ForgeProject[], linked?: LinkedWrite) {
    setToastAction(null);
    const before = liveProjects.current;
    const conflicts = new Set<string>();
    const merged = next.map((project) => {
      const previous = before.find((entry) => entry.id === project.id);
      if (!previous) return project;
      const result = rebaseDesignTextOverrides(previous, project);
      result.conflicts.forEach((path) => conflicts.add(path));
      return result.project;
    });
    liveProjects.current = merged;
    setHistory((prev) => record(prev, "Edit", before, merged, activeProjectId, linked));
    setProjects(merged);
    markDirty();
    if (conflicts.size) flash(`Some Design text changes could not be safely merged into Code: ${[...conflicts].join(", ")}. The existing code was kept.`);
  }

  useEffect(() => {
    liveProjects.current = projects;
  }, [projects]);

  useEffect(() => {
    liveActiveId.current = activeProjectId;
  }, [activeProjectId]);

  /**
   * A change only makes the document dirty. Nothing claims to be saved until storage has
   * confirmed the write, so the status bar never says saved over an empty store.
   */
  function markDirty() {
    setDirty(true);
    setSaveState("idle");
    setSaveError(null);
  }

  function scheduleSave(_next: ForgeProject[]) { void _next; markDirty(); }

  function undo() {
    const result = undoLog(history, liveProjects.current);
    if ("refused" in result) return;
    void (async () => {
      let projects = result.projects;
      if (result.linked) {
        const restored = await restoreLinkedFile(result.linked, "undo");
        if (!restored.ok) {
          flash(restored.message ?? "That edit could not be undone, so nothing was changed.");
          return;
        }
        // The file is the truth: the canvas shows what the disk now holds, not what the snapshot said.
        if (restored.ast) projects = projects.map((project) => (project.id === result.linked!.projectId ? { ...project, ast: restored.ast! } : project));
      }
      liveProjects.current = projects;
      setProjects(projects);
      setHistory(result.log);
      if (result.activeProjectId) setActiveProjectId(result.activeProjectId);
      scheduleSave(projects);
    })();
  }
  const undoRef = useRef<() => void>(() => {});
  undoRef.current = undo;

  function redo() {
    const result = redoLog(history, liveProjects.current);
    if ("refused" in result) return;
    void (async () => {
      let projects = result.projects;
      if (result.linked) {
        const restored = await restoreLinkedFile(result.linked, "redo");
        if (!restored.ok) {
          flash(restored.message ?? "That edit could not be redone, so nothing was changed.");
          return;
        }
        if (restored.ast) projects = projects.map((project) => (project.id === result.linked!.projectId ? { ...project, ast: restored.ast! } : project));
      }
      liveProjects.current = projects;
      setProjects(projects);
      setHistory(result.log);
      if (result.activeProjectId) setActiveProjectId(result.activeProjectId);
      scheduleSave(projects);
    })();
  }

  function withSelection(mutate: (project: ForgeProject, nodeId: string) => ForgeNode) {
    // With nothing selected the page itself is the target, so page-wide settings stay reachable.
    const anchor = sel();
    const live = liveProjects.current;
    const target = anchor ?? { projectId: activeProjectId, nodeId: (live.find((p) => p.id === activeProjectId) ?? live[0]).ast.id };
    // A shift-clicked set edits together, in one undo step: the panel shows their shared value and
    // every one of them receives the change.
    const ids = anchor ? selectionStore.idsFor(anchor.projectId) : [target.nodeId];
    // The edit lands on the tree the last commit wrote, never on the one this handler's render saw:
    // the panel redraws when the selection changes, so its callbacks outlive the document they close over.
    commit(editSelection(live, target.projectId, ids, mutate));
  }

  function setStyle(key: string, value: string) {
    withSelection((project, nodeId) =>
      updateNode(project.ast, nodeId, (node) => ({ ...node, style: { ...node.style, [key]: value } })),
    );
  }

  function setProp(key: string, value: string) {
    // "*" applies several props in one undo step (value is a JSON object of strings)
    let patch: Record<string, string> = { [key]: value };
    if (key === "*") {
      try {
        const parsed = JSON.parse(value) as Record<string, unknown>;
        patch = Object.fromEntries(Object.entries(parsed).filter(([, v]) => typeof v === "string")) as Record<string, string>;
      } catch {
        return;
      }
    }
    withSelection((project, nodeId) =>
      updateNode(project.ast, nodeId, (node) => ({ ...node, props: { ...node.props, ...patch } })),
    );
  }

  function setName(value: string) {
    withSelection((project, nodeId) => updateNode(project.ast, nodeId, (node) => ({ ...node, name: value })));
  }

  /** A resize from the handles: one commit on release, so it is one undo step, not one per pixel. */
  function resizeSelection(size: { width?: string; height?: string }) {
    withSelection((project, nodeId) =>
      updateNode(project.ast, nodeId, (node) => ({ ...node, style: { ...node.style, ...size } })),
    );
  }

  /**
   * Move the selected block among its siblings, the keyboard way. It is the same array move the
   * pointer drag ends in (lib/editor/keyboardReorder), so both routes produce one identical commit.
   */
  function moveSelection(direction: -1 | 1) {
    const anchor = sel();
    if (!anchor) return;
    const project = live().find((p) => p.id === anchor.projectId);
    if (!project) return;
    const parent = findParent(project.ast, anchor.nodeId);
    if (!parent) return;
    const at = parent.children.findIndex((child) => child.id === anchor.nodeId);
    const moved = reorderArray(parent.children, at, direction);
    if (!moved) return;
    commit(live().map((p) => (p.id === project.id ? { ...p, ast: updateNode(p.ast, parent.id, (node) => ({ ...node, children: [...moved] })) } : p)));
  }

  function setStyleDeep(key: string, value: string, deep: boolean) {
    if (!deep) { setStyle(key, value); return; }
    const apply = (n: ForgeNode, top: boolean): ForgeNode => ({
      ...n,
      style: top || n.style[key] !== undefined ? { ...n.style, [key]: value } : n.style,
      children: n.children.map((c) => apply(c, false)),
    });
    withSelection((project, nodeId) => updateNode(project.ast, nodeId, (node) => apply(node, true)));
  }

  function moveGroup(direction: -1 | 1) {
    const selectedNode = selectedNodeNow();
    const anchor = sel();
    if (!anchor || !selectedNode) return;
    const project = live().find((p) => p.id === anchor.projectId);
    const parent = project ? findParent(project.ast, selectedNode.id) : null;
    if (!project || !parent || parent.type === "Page") return;
    commit(live().map((p) => (p.id === project.id ? { ...p, ast: moveSibling(p.ast, parent.id, direction) } : p)));
  }

  function deleteSelected() {
    const anchor = sel();
    if (!anchor) return;
    const project = live().find((p) => p.id === anchor.projectId);
    if (!project) return;
    const multi = multiNow();
    const ids = (multi.length > 1 ? multi : [anchor.nodeId]).filter((id) => id !== project.ast.id);
    if (!ids.length) return;
    let ast = project.ast;
    for (const id of ids) ast = removeNode(ast, id);
    commit(live().map((p) => (p.id === project.id ? { ...p, ast } : p)));
    selectionStore.clear();
    flash(ids.length > 1 ? `Removed ${ids.length} blocks` : "Removed");
  }

  function removeWithGhost() {
    const selectedNode = selectedNodeNow();
    const anchor = sel();
    if (!anchor || !selectedNode || selectedNode.type === "Page") return;
    const pr = live().find((x) => x.id === anchor.projectId);
    const par = pr ? findParent(pr.ast, selectedNode.id) : null;
    const el = findNodeElement(selectedNode.id);
    const r = el?.getBoundingClientRect();
    if (pr && par && r) setGhost({ w: Math.max(80, Math.round(r.width)), h: Math.max(28, Math.round(r.height)), projectId: pr.id, parentId: par.id, index: siblingIndex(pr.ast, selectedNode.id), node: selectedNode, left: Math.max(8, Math.min(r.left, window.innerWidth - 120)), top: Math.max(64, Math.min(r.top, window.innerHeight - 80)) });
    deleteSelected();
  }
  async function uploadImage(file: File): Promise<string | null> {
    if (file.size > 4 * 1024 * 1024) { flash("Image must be under 4 MB"); return null; }
    try {
      const r = await fetch("/api/upload", { method: "POST", headers: { "content-type": file.type }, body: file });
      if (!r.ok) { flash((await r.json().catch(() => ({}))).error ?? "Upload failed"); return null; }
      return (await r.json()).url as string;
    } catch { flash("Upload failed"); return null; }
  }
  async function replaceSelectedImage(file: File) { const url = await uploadImage(file); if (url) { setProp("src", url); flash("Image replaced"); } }
  async function placeImage(file: File) {
    if (!ghost) return; const url = await uploadImage(file); if (!url) return;
    const node = { ...ghost.node, props: { ...ghost.node.props, src: url } };
    commit(live().map((p) => (p.id === ghost.projectId ? { ...p, ast: insertChild(p.ast, ghost.parentId, node, ghost.index) } : p)));
    setSelection({ projectId: ghost.projectId, nodeId: node.id }); setGhost(null);
  }
  function addBack() {
    if (!ghost) return;
    if (ghost.node.type === "Text" || ghost.node.type === "Heading") {
      const node = { ...ghost.node, props: { ...ghost.node.props, text: "Type here" } };
      commit(live().map((p) => (p.id === ghost.projectId ? { ...p, ast: insertChild(p.ast, ghost.parentId, node, ghost.index) } : p)));
      setSelection({ projectId: ghost.projectId, nodeId: node.id }); setQeOpen(true); setGhost(null); return;
    }
    commit(live().map((p) => (p.id === ghost.projectId ? { ...p, ast: insertChild(p.ast, ghost.parentId, ghost.node, ghost.index) } : p)));
    setSelection({ projectId: ghost.projectId, nodeId: ghost.node.id });
    setGhost(null);
  }
  // A dashed slot only exists while nothing is selected: selecting anything puts it away.
  useEffect(() => selectionStore.subscribe(() => { if (selectionStore.get().selection) setGhost(null); }), []);

  function duplicateSelected() {
    const selectedNode = selectedNodeNow();
    const anchor = sel();
    if (!anchor || !selectedNode || selectedNode.type === "Page") return;
    const copy = cloneWithNewIds(selectedNode);
    withSelection((project, nodeId) => insertAfter(project.ast, nodeId, copy));
    selectionStore.select(anchor.projectId, copy.id);
  }

  /** Drag-to-reorder from the layer tree: land the node at an index inside its own parent. */
  function reorderNode(nodeId: string, parentId: string, index: number) {
    commit(live().map((p) => (p.id === activeProjectId ? { ...p, ast: moveNode(p.ast, nodeId, parentId, index) } : p)));
  }

  /**
   * A tree drag that carries a selection. The index the tree reports counts the parent's children
   * before anything moves, so the blocks taken out from above it are discounted first.
   */
  function reorderNodes(ids: string[], parentId: string, index: number) {
    const project = activeProject;
    const parent = findNode(project.ast, parentId);
    if (!parent) return;
    const above = parent.children.slice(0, index).filter((child) => ids.includes(child.id)).length;
    const at = Math.max(0, index - above);
    commit(live().map((p) => (p.id === project.id ? { ...p, ast: moveNodes(p.ast, ids, parentId, at) } : p)));
  }

  /**
   * A drag that starts in the layer tree. The canvas reads the drag from the same store a canvas
   * drag writes to, so a tree row dropped on another project travels the canvas path exactly.
   */
  function treeDragStart(nodeId: string) {
    const project = activeProject;
    const inSelection =
      selectionStore.idsFor(project.id).length > 1 && selectionStore.has(nodeId);
    dragStore.begin({ projectId: project.id, nodeId, ids: inSelection ? selectionStore.idsFor(project.id) : [nodeId] });
  }

  function moveSelected(direction: -1 | 1) {
    withSelection((project, nodeId) => moveSibling(project.ast, nodeId, direction));
  }

  function insertPreset(presetId: string) {
    const project = live().find((p) => p.id === activeProjectId) ?? live()[0]!;
    const built = buildPreset(presetId);
    if (!built) return;
    const preset = adoptPart(built, project);
    const anchor = sel();
    const target =
      anchor && anchor.projectId === project.id ? findNode(project.ast, anchor.nodeId) : null;
    const parent = target ? (canContain(target.type) ? target : findParent(project.ast, target.id)) : null;
    // Whole page sections (Navbar, Hero, Pricing...) always go on the page itself, right after the section you are in. They never nest inside each other.
    let ast: ForgeNode;
    if (presetId.startsWith("sec-")) {
      let top: ForgeNode | null = target;
      while (top && findParent(project.ast, top.id) && findParent(project.ast, top.id)!.id !== project.ast.id) top = findParent(project.ast, top.id);
      ast = top && top.id !== project.ast.id ? insertAfter(project.ast, top.id, preset) : insertChild(project.ast, project.ast.id, preset);
    } else {
      ast = parent ? insertChild(project.ast, parent.id, preset) : insertChild(project.ast, project.ast.id, preset);
    }
    commit(live().map((p) => (p.id === project.id ? { ...p, ast } : p)));
    setSelection({ projectId: project.id, nodeId: preset.id });
    flash(`${preset.name} added`);
  }

  function applyCharacterPatch(projectId: string, nodeId: string | null, patch: { props: Record<string, string> }, label: string) {
    const project = live().find((p) => p.id === projectId);
    if (!project) return;
    const chars: string[] = [];
    const walk = (n: ForgeNode) => { if (n.type === "Character") chars.push(n.id); n.children.forEach(walk); };
    const start = nodeId ? findNode(project.ast, nodeId) : null;
    if (start) walk(start);
    if (!chars.length) walk(project.ast);
    const targetId = chars[0];
    if (!targetId) { flash("Add a character first, then drop skins and animations onto it"); return; }
    const props = { ...patch.props };
    const node = findNode(project.ast, targetId);
    if (node && node.props.kind === "plush") delete props.bodyColor;
    commit(live().map((p) => (p.id === projectId ? { ...p, ast: updateNode(p.ast, targetId, (n) => ({ ...n, props: { ...n.props, ...props } })) } : p)));
    setSelection({ projectId, nodeId: targetId });
    setActiveProjectId(projectId);
    dragStore.end();
    flash(`${label} applied to ${node?.name ?? "character"}`);
  }

  function insertLibraryNode(source: ForgeNode, label: string) {
    const project = live().find((p) => p.id === activeProjectId) ?? live()[0];
    let incoming = cloneWithNewIds(source);
    const wholeTemplate = source.type === "Page";
    if (incoming.type === "Page") {
      incoming = {
        ...incoming,
        type: "Section",
        name: `${incoming.name} section`,
        style: { ...incoming.style, minHeight: "100%", width: "100%", flex: "1" },
      };
    }
    if (!wholeTemplate) incoming = adoptPart(incoming, project);
    const anchor = sel();
    const target =
      !wholeTemplate && anchor && anchor.projectId === project.id
        ? findNode(project.ast, anchor.nodeId)
        : null;
    const parent = target ? (canContain(target.type) ? target : findParent(project.ast, target.id)) : null;
    const page = project.ast;
    const starterOnly =
      page.children.length === 1 && page.children[0].name === "Getting started";
    const ast = wholeTemplate && starterOnly
      ? { ...page, children: [incoming] }
      : parent
        ? insertChild(project.ast, parent.id, incoming)
        : insertChild(project.ast, project.ast.id, incoming);
    commit(live().map((p) => (p.id === project.id ? { ...p, ast } : p)));
    setSelection({ projectId: project.id, nodeId: incoming.id });
    flash(`${label} added to ${project.name}`);
  }

  function applyFont(stack: string, label: string) {
    const project = activeProject;
    const anchor = sel();
    const targetId =
      anchor && anchor.projectId === project.id ? anchor.nodeId : project.ast.id;
    const ast = updateNode(project.ast, targetId, (node) => ({
      ...node,
      style: { ...node.style, fontFamily: stack },
    }));
    commit(live().map((p) => (p.id === project.id ? { ...p, ast } : p)));
    flash(`${label} applied`);
  }

  function transferSelectedTo(targetProjectId: string, mode: "move" | "copy") {
    const snapshot = projects;
    const current = liveProjects.current;
    const anchor = selectionStore.get().selection;
    if (!anchor || current !== snapshot) { flash("Projects are updating. Please try the transfer again."); return; }
    const sourceProject = snapshot.find((project) => project.id === anchor.projectId);
    const targetProject = snapshot.find((project) => project.id === targetProjectId);
    if (!sourceProject || !targetProject || sourceProject.id === targetProject.id ||
        !openIdsRef.current.includes(sourceProject.id) || !openIdsRef.current.includes(targetProject.id)) {
      flash("Choose another open project as the destination.");
      return;
    }
    const selected = topLevelTransferNodes(sourceProject.ast, selectionStore.idsFor(sourceProject.id));
    if (!selected.length) { flash("Select a block other than the page to transfer."); return; }
    const ids = selected.map((node) => node.id);
    const grabbedId = ids.includes(anchor.nodeId) ? anchor.nodeId : ids[0];
    const stillCurrent = () =>
      liveProjects.current === snapshot &&
      openIdsRef.current.includes(sourceProject.id) &&
      openIdsRef.current.includes(targetProject.id);

    // A click supplies only the gesture's intent; the existing frame-drop code plans and applies it.
    dragStore.end();
    dragStore.setAlt(mode === "copy");
    dragStore.begin({ projectId: sourceProject.id, nodeId: grabbedId, ids });
    dropOnFrame(targetProject.id, { getData: () => "" } as unknown as DataTransfer, stillCurrent);
  }

  function dropOnNode(
    projectId: string,
    nodeId: string,
    shiftKey: boolean,
    dataTransfer: DataTransfer,
    place: "before" | "inside" | "after" = "inside",
    transferGuard?: () => boolean,
  ) {
    const drag = dragStore.get().drag;
    // The tour's one lesson is this gesture: the first time a block really lands, it has been learned.
    if (drag?.nodeId && drag.projectId !== projectId) setToured(true);
    // A block cannot be dropped into itself or into its own child: the tree would have to contain
    // itself. It is refused here, with the reason on screen, instead of silently doing nothing.
    if (drag?.nodeId) {
      const target = findNode(projects.find((p) => p.id === projectId)?.ast ?? NO_PROJECT.ast, nodeId);
      const source = projects.find((p) => p.id === drag.projectId);
      if (target && source && (drag.nodeId === nodeId || isDescendant(source.ast, drag.nodeId, nodeId))) {
        flash("A block cannot go inside itself.");
        dragStore.end();
        return;
      }
    }
    // The gesture carries the intent: Alt held means copy, and everything else follows from where
    // the block is dropped. There is no mode to switch on.
    const alt = dragStore.get().alt;
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) return;
    const targetNode = findNode(targetProject.ast, nodeId);
    if (!targetNode) return;

    const presetId = dataTransfer.getData("application/x-forge-preset");
    const skinPayload = dataTransfer.getData("application/x-forge-skin");
    const animPayload = dataTransfer.getData("application/x-forge-anim");
    if (skinPayload || animPayload) {
      try {
        const parsed = JSON.parse(skinPayload || animPayload) as { props?: Record<string, string>; anim?: string; name?: string };
        const props: Record<string, string> = skinPayload ? { ...(parsed.props ?? {}) } : { anim: String(parsed.anim ?? "") };
        applyCharacterPatch(projectId, nodeId, { props }, parsed.name ?? (skinPayload ? "Skin" : "Animation"));
      } catch { /* ignore malformed payload */ }
      return;
    }
    let incoming: ForgeNode | null = null;
    let source: { projectId: string; nodeId: string } | null = null;
    let moving = false;

    const jsonPayload = dataTransfer.getData("application/x-forge-json");

    // Dragging a multi-selection carries every selected block, in the order they sit in the document,
    // as one change so a single undo puts them all back. Move takes them out of the project they came
    // from; Copy leaves that project alone and lands fresh copies. Both work across projects: a
    // selection dragged from one preview to another arrives native to its new home, planned the same
    // way a single block is, so colours, fonts and links are decided before either tree is written.
    const draggedIds = drag && drag.ids && drag.ids.length > 1 ? drag.ids : null;
    if (drag && draggedIds && !presetId && !jsonPayload) {
      const copying = alt;
      const donor = projects.find((p) => p.id === drag.projectId);
      // Document order, not click order: the blocks land in the order they sit in the source.
      const picked = donor ? topLevelTransferNodes(donor.ast, draggedIds) : [];
      if (donor && picked.length) {
        // Dropping the selection onto itself, or into one of the blocks coming with it, is not a move.
        if (picked.some((node) => node.id === nodeId || findNode(node, nodeId))) {
          dragStore.end();
          return;
        }
        const crossProject = donor.id !== targetProject.id;
        const targetParent = targetNode.type === "Page" ? null : findParent(targetProject.ast, targetNode.id);
        const parentId = place === "inside" && canContain(targetNode.type) ? targetNode.id : targetParent?.id ?? targetProject.ast.id;
        let targetAst = targetProject.ast;
        let sourceAst = donor.ast;
        if (!copying) {
          for (const node of picked) {
            targetAst = removeNode(targetAst, node.id);
            sourceAst = removeNode(sourceAst, node.id);
          }
        }
        // Where the first block lands, read from the tree as it stands after the move, so a
        // selection that already sits next to the target does not jump to the end.
        const after = findNode(targetAst, parentId)?.children ?? [];
        const at = after.findIndex((child) => child.id === targetNode.id);
        const refId =
          place === "before" && targetNode.type !== "Page"
            ? targetNode.id
            : place === "after" && targetNode.type !== "Page"
              ? after[at + 1]?.id ?? null
              : place === "inside" && canContain(targetNode.type)
                ? null
                : after[at + 1]?.id ?? null;
        const base = refId ? Math.max(0, after.findIndex((child) => child.id === refId)) : after.length;
        const inserted: ForgeNode[] = [];
        const plans: SwapReport[] = [];
        picked.forEach((node, offset) => {
          let incoming = copying ? cloneWithNewIds(node) : node;
          if (crossProject) {
            const plan = planSwap(incoming, donor.ast, targetProject.ast);
            // The block keeps the name of the project it came out of, so its own rules can be shown
            // inside a layer scoped to that project instead of loose on the site it landed in.
            incoming = stampImported(plan.node, donor.id);
            plans.push(plan.report);
          }
          targetAst = insertChild(targetAst, parentId, incoming, base + offset);
          inserted.push(incoming);
        });
        const next = projects.map((project) => {
          if (project.id === targetProject.id) return { ...project, ast: targetAst };
          if (!copying && project.id === donor.id) return { ...project, ast: sourceAst };
          return project;
        });
        const verb = copying ? "Copied" : "Moved";
        const carried = carriedLine(plans);
        const write = () => {
          if (transferGuard && !transferGuard()) { flash("A project changed or closed before confirmation. Nothing was transferred; please retry."); return; }
          commit(next);
          setSelection({ projectId: targetProject.id, nodeId: inserted[0].id });
          setMulti(inserted.map((node) => node.id));
          setActiveProjectId(targetProject.id);
          flash(`${verb} ${inserted.length} blocks to ${targetProject.name}, ${transferPlacement(targetNode, place)}${carried ? `. ${carried}` : ""}`, {
            label: copying ? "Undo copy" : "Undo move",
            onAction: () => { setToast(null); setToastAction(null); undoRef.current(); },
          });
        };
        dragStore.end();
        // Across projects the report comes first: the same contract a swap gets.
        if (crossProject && plans.length) {
          setPendingMigration({
            mode: copying ? "copy" : "move",
            sides: [{ project: targetProject.name, from: donor.name, part: `${inserted.length} blocks`, report: combineReports(plans) }],
            expectedProjects: projects,
            requiredOpenProjectIds: [donor.id, targetProject.id],
            placement: transferPlacement(targetNode, place),
            apply: write,
          });
          return;
        }
        write();
        return;
      }
      // A multi-selection with nothing left to carry (stale ids) must not fall through and copy the
      // one grabbed block: the drag said the whole selection, so it does nothing instead.
      dragStore.end();
      return;
    }

    if (!presetId && !jsonPayload && drag && !alt && !shiftKey && drag.projectId !== projectId) {
      const sp = projects.find((p) => p.id === drag.projectId);
      const sn = sp ? findNode(sp.ast, drag.nodeId) : null;
      if (sp && sn && sn.type !== "Page" && targetNode.type !== "Page" && sn.id !== targetNode.id) {
        if (findNode(sn, targetNode.id) || findNode(targetNode, sn.id)) {
          flash("Can't swap a part with its own parent or child");
          dragStore.end();
          return;
        }
        if (sp.id === targetProject.id) {
          // Same project: the two parts change places inside one tree.
          const a = swapInTree(sp.ast, targetNode.id, sn);
          const b = swapInTree(a, sn.id, targetNode);
          commit(projects.map((project) => (project.id === sp.id ? { ...project, ast: b } : project)));
          setSelection({ projectId: sp.id, nodeId: targetNode.id });
          dragStore.end();
          flash(`Swapped ${sn.name} with ${targetNode.name}`);
          return;
        }
        // Two projects: each part is planned into its new home (recoloured, re-fonted, checked
        // for assets and links) before either tree is written, so a swap is never half done. The
        // plans wait for the migration report: nothing is saved until it is confirmed.
        const intoTarget = planSwap(sn, sp.ast, targetProject.ast);
        const intoSource = planSwap(targetNode, targetProject.ast, sp.ast);
        dragStore.end();
        setPendingMigration({
          mode: "swap",
          // Each side names the project the part is in now and the one it lands in: the sentence at
          // the top reads both, and naming a part with its destination says the opposite.
          sides: [
            { project: targetProject.name, from: sp.name, part: sn.name, report: intoTarget.report },
            { project: sp.name, from: targetProject.name, part: targetNode.name, report: intoSource.report },
          ],
          expectedProjects: projects,
          requiredOpenProjectIds: [sp.id, targetProject.id],
          apply: () => {
            const next = projects.map((project) =>
              project.id === targetProject.id ? { ...project, ast: swapInTree(targetProject.ast, targetNode.id, stampImported(intoTarget.node, sp.id)) }
              : project.id === sp.id ? { ...project, ast: swapInTree(sp.ast, sn.id, stampImported(intoSource.node, targetProject.id)) }
              : project,
            );
            commit(next);
            setSelection({ projectId: targetProject.id, nodeId: intoTarget.node.id });
            setActiveProjectId(targetProject.id);
            flash(`Swapped ${sn.name} with ${targetNode.name}. ${reportLine(intoTarget.report)}`, {
              label: "Undo swap",
              onAction: () => { setToast(null); setToastAction(null); undoRef.current(); },
            });
          },
        });
        return;
      }
    }


    if (presetId) {
      incoming = buildPreset(presetId);
    } else if (jsonPayload) {
      try {
        const parsed = JSON.parse(jsonPayload) as ForgeNode;
        if (parsed && parsed.type) incoming = cloneWithNewIds(parsed);
      } catch {
        return;
      }
    } else if (drag) {
      const sourceProject = projects.find((p) => p.id === drag.projectId);
      const sourceNode = sourceProject ? findNode(sourceProject.ast, drag.nodeId) : null;
      if (sourceProject && sourceNode) {
        source = drag;
        moving = !alt;
        incoming = moving ? sourceNode : cloneWithNewIds(sourceNode);
      }
    }

    if (!incoming) return;
    if (incoming.type === "Page") return;
    const fromElsewhere = Boolean(presetId || jsonPayload) || (source !== null && source.projectId !== projectId);
    let carryReport: SwapReport | null = null;
    if (source && source.projectId !== projectId) {
      // A part dragged out of another project arrives native: colours, fonts and radius follow the
      // project it lands in, and anything that cannot come across is reported, not discovered later.
      const donor = projects.find((p) => p.id === source.projectId);
      if (donor) {
        const plan = planSwap(incoming, donor.ast, targetProject.ast);
        incoming = stampImported(plan.node, donor.id);
        carryReport = plan.report;
      }
    } else if (fromElsewhere) incoming = adoptPart(incoming, targetProject);
    if (source && (source.nodeId === nodeId || findNode(incoming, nodeId))) return;

    const inserted = incoming;
    let next = projects.map((project) => {
      let ast = project.ast;
      if (moving && source && project.id === source.projectId) {
        ast = removeNode(ast, source.nodeId);
      }
      if (project.id === projectId) {
        if (shiftKey) {
          const parent = findParent(ast, nodeId);
          if (parent) {
            ast = updateNode(ast, parent.id, (node) => ({
              ...node,
              children: node.children.map((child) => (child.id === nodeId ? inserted : child)),
            }));
          }
        } else if (place === "before" && targetNode.type !== "Page") {
          ast = insertBefore(ast, nodeId, inserted);
        } else if (place === "after" && targetNode.type !== "Page") {
          ast = insertAfter(ast, nodeId, inserted);
        } else if (canContain(targetNode.type)) {
          ast = insertChild(ast, nodeId, inserted);
        } else {
          ast = insertAfter(ast, nodeId, inserted);
        }
      }
      return ast === project.ast ? project : { ...project, ast };
    });

    // Inside one project the name is the same on both sides, so "to <project>" would say nothing:
    // the toast names the block and where it went instead.
    const sameProject = Boolean(source && source.projectId === projectId);
    const where =
      targetNode.type === "Page"
        ? ""
        : ` ${place === "before" ? "above" : place === "after" ? "below" : "into"} ${targetNode.name}`;
    const write = () => {
      if (transferGuard && !transferGuard()) { flash("A project changed or closed before confirmation. Nothing was transferred; please retry."); return; }
      commit(next);
      setSelection({ projectId, nodeId: inserted.id });
      setMulti([inserted.id]);
      setActiveProjectId(projectId);
      flash(
        presetId
          ? `${inserted.name} inserted`
          : sameProject
            ? `${moving ? "Moved" : "Copied"} ${inserted.name}${where}`
            : `${moving ? "Moved" : "Copied"} ${inserted.name} to ${targetProject.name}, ${transferPlacement(targetNode, place)}`,
        source && source.projectId !== projectId ? {
          label: moving ? "Undo move" : "Undo copy",
          onAction: () => { setToast(null); setToastAction(null); undoRef.current(); },
        } : undefined,
      );
    };
    dragStore.end();
    // A part arriving from another project shows its migration report first, like a swap does.
    if (carryReport && source && !sameProject && !presetId) {
      setPendingMigration({
        mode: moving ? "move" : "copy",
        sides: [{ project: targetProject.name, from: (projects.find((p) => p.id === source?.projectId) ?? targetProject).name, part: inserted.name, report: carryReport }],
        expectedProjects: projects,
        requiredOpenProjectIds: [source.projectId, targetProject.id],
        placement: transferPlacement(targetNode, place),
        apply: write,
      });
      return;
    }
    write();
  }

  /** Write a confirmed migration: one commit, so one undo puts every project back. */
  function applyPendingMigration() {
    const migration = pendingMigration;
    if (!migration) return;
    setPendingMigration(null);
    if (
      liveProjects.current !== migration.expectedProjects ||
      migration.requiredOpenProjectIds.some((id) => !openIdsRef.current.includes(id))
    ) {
      flash("A source or destination project changed or closed while you reviewed this move. Nothing was changed; review it again.");
      return;
    }
    migration.apply();
  }

  function dropOnFrame(projectId: string, dataTransfer: DataTransfer, transferGuard?: () => boolean) {
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;
    dropOnNode(projectId, project.ast.id, false, dataTransfer, "inside", transferGuard);
  }

  async function saveVersion() {
    const version: ForgeVersion = {
      id: uid("ver"),
      projectId: activeProject.id,
      name: `Version ${versions.filter((item) => item.projectId === activeProject.id).length + 1}`,
      at: Date.now(),
      ast: cloneWithNewIds(activeProject.ast),
    };
    setVersions((prev) => [version, ...prev].slice(0, 40));
    const wrote = await persistVersion(projects, { activeProjectId, openIds, home }, activeProject.id, version.name);
    if (!wrote.ok) {
      flash(`${version.name} kept in this browser only: ${wrote.error ?? "the server did not answer"}`);
      return;
    }
    // The record is the truth for versions too: read back what it holds, newest first.
    const list = await loadVersions();
    if (list.length) {
      setVersions(
        list
          .filter((v) => (v as { ast?: unknown }).ast)
          .map((v) => ({ id: v.id, projectId: v.projectId, name: v.name, at: v.at, ast: (v as unknown as { ast: ForgeNode }).ast })),
      );
    }
    flash(`${version.name} saved to the server`);
  }

  function restoreVersion(version: ForgeVersion) {
    commit(
      projects.map((project) =>
        project.id === version.projectId ? { ...project, ast: cloneWithNewIds(version.ast) } : project,
      ),
    );
    setSelection(null);
    flash(`${version.name} restored`);
  }

  const pullFromApi = useCallback((pid: string, ast: ForgeNode) => setProjects((prev) => prev.map((x) => (x.id === pid ? { ...x, ast } : x))), []);

  function closePanels() {
    setLibraryOpen(false);
    setProjectsOpen(false);
    setVersionsOpen(false);
    setCodeProjectId(null);
  }

  function setCodeOpen(open: boolean) {
    setCodeProjectId(open ? activeProject.id : null);
  }

  function goHome() {
    closePanels();
    setExportOpen(false);
    closePreview();
    setGuideOpen(false);
    setSettingsOpen(false);
    setAgentsOpen(false);
    setSelection(null);
    setHome(true);
  }

  function requestHome(tab: "project" | "template", download = false) {
    setDownloadMode(download);
    if (!dirty || home) { setHomeTab(tab); goHome(); return; }
    setLeaveAsk(tab);
  }

  function discardChanges() {
    let next: ForgeProject[] = [];
    try {
      const stored = window.localStorage.getItem(projectsKey());
      if (stored) {
        const parsed = JSON.parse(stored) as ForgeProject[];
        if (Array.isArray(parsed) && parsed.length) next = parsed.filter((x) => x && x.ast).map((x) => sanitizeProject({ ...x, name: String(x.name ?? "Project").slice(0, 80) }));
      }
    } catch { /* keep seeds */ }
    setProjects(next);
    setOpenIds(next.slice(0, MAX_OPEN_PROJECTS).map((x) => x.id));
    setActiveProjectId(next[0]?.id ?? "");
    setHistory({ past: [], future: [] });
    setSelection(null);
    setDirty(false);
    setSaveState("saved");
    setSaveError(null);
  }

  /**
   * Bring a project an agent built into this browser: paste the connection code (<projectId>.<key>)
   * from the agent, fetch its tree with that key, and store it as a local project so it shows up in
   * Projects and opens in the editor like any other.
   */
  async function adoptProject(code: string): Promise<string | null> {
    const raw = code.trim();
    const m = /([a-z0-9_]+)\s*[.\s:,]\s*((?:sdex_sk_|sdex_wk_)[A-Za-z0-9]+)/i.exec(raw);
    if (!m) return "Paste the connection code from the agent: projectId.key";
    const [, id, key] = m;
    let payload: { id: string; name: string; ast: ForgeNode };
    try {
      const r = await fetch(`/api/v1/projects/${encodeURIComponent(id)}?key=${encodeURIComponent(key)}`, { cache: "no-store" });
      if (!r.ok) return r.status === 401 ? "That code does not open a project. Check the key." : `Could not open that project (${r.status}).`;
      payload = (await r.json()) as { id: string; name: string; ast: ForgeNode };
      if (!payload?.ast) return "That project came back empty.";
    } catch {
      return "Could not reach the server.";
    }
    const project: ForgeProject = { id: payload.id, name: payload.name || "Agent project", ast: payload.ast, theme: DEFAULT_THEME };
    const next = [...projects.filter((x) => x.id !== project.id), project];
    commit(next);
    // An adopted project is already saved on the server: persist it here too, and only report
    // saved when the local write actually landed.
    const nextOpen = promoteOpenProject(openIds, project.id);
    const wrote = await saveProjects(next, { activeProjectId: project.id, openIds: nextOpen.openIds, home: false });
    setSaveState(wrote.ok ? "saved" : "failed");
    setDirty(!wrote.ok);
    setSaveError(wrote.ok ? null : wrote.error ?? "the local copy did not save");
    setActiveProjectId(project.id);
    setOpenIds(nextOpen.openIds);
    setSelection(null);
    setHome(false);
    flash(nextOpen.evictedId ? `Opened ${project.name}; ${projects.find((x) => x.id === nextOpen.evictedId)?.name ?? "an older project"} remains saved in Projects, not on the canvas` : `Opened ${project.name} from an agent`);
    return null;
  }

  function openProject(id: string) {
    const project = live().find((entry) => entry.id === id);
    if (!project) return;
    const next = promoteOpenProject(openIds, id);
    setOpenIds(next.openIds);
    setActiveProjectId(id);
    if (next.evictedId) {
      const evicted = live().find((entry) => entry.id === next.evictedId);
      flash(`Opened ${project.name}; ${evicted?.name ?? "an older project"} remains in Projects but is closed on the canvas`);
    }
  }

  function closeCanvasProject(id: string) {
    if (openIds.length <= 1) return;
    const closed = closeOpenProject(openIds, id, activeProjectId);
    if (closed.openIds.length === openIds.length) return;
    setOpenIds(closed.openIds);
    if (closed.activeProjectId !== activeProjectId) {
      setActiveProjectId(closed.activeProjectId);
      selectionStore.clear();
    }
    const project = live().find((entry) => entry.id === id);
    flash(`${project?.name ?? "Project"} closed on the canvas; it is still in Projects`);
  }

  function startWith(item: StartItem) {
    const theme = DEFAULT_THEME;
    let project: ForgeProject;
    if (item.kind === "template") {
      project = { id: newProjectId(projects.map((p) => p.id)), name: item.name, ast: item.node };
    } else {
      const base = makeBlank(`${item.name}`);
      // A new project has no starter section any more, so the piece the person picked is the first
      // block of the page itself. Reading children[0] here threw and the click did nothing.
      if (item.kind === "piece") base.ast = { ...base.ast, children: [item.node] };
      else { base.ast.style = { ...base.ast.style, fontFamily: item.stack }; base.theme = { ...theme, font: item.stack }; }
      project = base;
    }
    commit([...projects, project]);
    if (pickFor && item.kind === "template") {
      const oldId = pickFor;
      setOpenIds((prev) => {
        const cur = prev.length ? prev : projects.slice(0, MAX_OPEN_PROJECTS).map((x) => x.id);
        return cur.includes(oldId) ? cur.map((x) => (x === oldId ? project.id : x)) : promoteOpenProject(cur, project.id).openIds;
      });
      setActiveProjectId(project.id);
      setPickFor(null);
      setSelection(null);
      setHome(false);
      flash(`${item.name} added. You are back in the editor`);
      return;
    }
    openProject(project.id);
    setSelection(null);
    setHome(false);
    flash(`${item.name} is ready in a new project`);
  }

  function downloadTemplate(item: { kind: "template"; name: string; node: ForgeNode }) {
    const project: ForgeProject = { id: newProjectId(projects.map((p) => p.id)), name: item.name, ast: item.node };
    // The zip is the code. The json is the same template as a tree, so it can come back into the app later.
    const tree = JSON.stringify({ format: "sdex-studio/template", version: 1, name: item.name, tree: item.node }, null, 2);
    const slug = item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "template";
    void downloadProjectZip(project)
      .then(() => {
        const url = URL.createObjectURL(new Blob([tree], { type: "application/json" }));
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${slug}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        flash(`${item.name}.zip and .json saved to your device`);
      })
      .catch(() => flash("That template could not be downloaded"));
  }

  function makeBlank(name: string): ForgeProject {
    return blankSkeleton(name, projects.length + 1, projects.map((p) => p.id));
  }

  function createProject() {
    const project = blankSkeleton(`Untitled ${live().length + 1}`, live().length + 1);
    const page = project.ast;
    commit([...live(), project]);
    openProject(project.id);
    setSelection({ projectId: project.id, nodeId: page.id });
    flash("Project created");
  }

  function renameProject(id: string, name: string) {
    commit(live().map((project) => (project.id === id ? { ...project, name } : project)));
  }

  function duplicateProject(id: string) {
    const source = live().find((project) => project.id === id);
    if (!source) return;
    const copy: ForgeProject = {
      ...source,
      id: uid("proj"),
      name: `${source.name} copy`,
      ast: cloneWithNewIds(source.ast),
    };
    commit([...live(), copy]);
    flash(`${copy.name} created`);
  }

  function deleteProject(id: string) {
    if (live().length < 2) return;
    toTrash(live().filter((project) => project.id === id));
    const next = live().filter((project) => project.id !== id);
    commit(next);
    const nextActive = activeProjectId === id ? next[0]?.id ?? "" : activeProjectId;
    setOpenIds((prev) => restoreOpenProjects(prev.filter((openId) => openId !== id), next.map((project) => project.id), nextActive));
    if (activeProjectId === id) setActiveProjectId(nextActive);
    if (sel()?.projectId === id) selectionStore.clear();
    flash("Moved to Trash");
  }

  function deleteProjects(ids: string[]) {
    toTrash(live().filter((x) => ids.includes(x.id)));
    const next = live().filter((x) => !ids.includes(x.id));
    commit(next);
    const nextActive = next.some((x) => x.id === activeProjectId) ? activeProjectId : next[0]?.id ?? "";
    setOpenIds((prev) => restoreOpenProjects(prev.filter((x) => next.some((n) => n.id === x)), next.map((x) => x.id), nextActive));
    if (nextActive !== activeProjectId) setActiveProjectId(nextActive);
    // Deleting the last project is allowed: the library goes back to empty and the person lands on
    // the home, which is where a first run starts too.
    if (!next.length) { setDirty(false); goHome(); }
    const anchor = sel();
    if (anchor && !next.some((x) => x.id === anchor.projectId)) selectionStore.clear();
    flash(`${ids.length} project${ids.length === 1 ? "" : "s"} moved to Trash`);
  }

  function recolor(from: string, to: string) {
    commit(live().map((p) => (p.id === activeProjectId ? { ...p, ast: recolorAll(p.ast, from, to) } : p)));
  }
  function replaceText(find: string, rep: string): number {
    const project = live().find((p) => p.id === activeProjectId) ?? live()[0];
    const r = replaceTextAll(project.ast, find, rep);
    if (r.count > 0) { commit(live().map((p) => (p.id === project.id ? { ...p, ast: r.ast } : p))); flash(`Replaced ${r.count} place${r.count === 1 ? "" : "s"}`); }
    return r.count;
  }
  function setPalette(pal: Partial<ForgeTheme>) {
    const project = live().find((p) => p.id === activeProjectId) ?? live()[0];
    const from = themeOf(project);
    const to = { ...from, ...pal };
    commit(live().map((p) => (p.id === project.id ? retokenProject(p, from, to) : p)));
    flash("Palette applied");
  }

  function setTheme(key: keyof ForgeTheme, value: string) {
    const project = live().find((p) => p.id === activeProjectId) ?? live()[0];
    const from = themeOf(project);
    const to = { ...from, [key]: value };
    commit(live().map((p) => (p.id === project.id ? retokenProject(p, from, to) : p)));
    flash("Theme updated");
  }

  /** Open a text session on one block. Only a block that holds text can be written in. */
  function startSession(nodeId: string) {
    if (sessionRef.current) return;
    const project = projects.find((p) => p.id === activeProjectId) ?? activeProject;
    const node = findNode(project.ast, nodeId);
    if (!node || typeof node.props.text !== "string") return;
    sessionRef.current = { projectId: project.id, nodeId, text: node.props.text };
    editStore.set({ projectId: project.id, nodeId });
    setEditSession({ projectId: project.id, nodeId });
    setSelection({ projectId: project.id, nodeId });
    setMulti([nodeId]);
  }

  /** Every keystroke lands here, in a ref: the document is not touched while someone is writing. */
  function updateSessionText(nodeId: string, text: string) {
    const session = sessionRef.current;
    if (session && session.nodeId === nodeId) session.text = text;
  }

  /**
   * Close the session. The whole session becomes one document operation, so one undo puts the
   * block back the way it was before the first keystroke, not one character at a time.
   */
  function endSession() {
    const session = sessionRef.current;
    if (!session) return;
    sessionRef.current = null;
    editStore.set(null);
    setEditSession(null);
    const project = live().find((p) => p.id === session.projectId);
    const node = project ? findNode(project.ast, session.nodeId) : null;
    if (!project || !node) return;
    const before = node.props.text ?? "";
    if (session.text === before) return;
    commit(
      live().map((p) =>
        p.id === session.projectId
          ? { ...p, ast: updateNode(p.ast, session.nodeId, (n) => ({ ...n, props: { ...n.props, text: session.text } })) }
          : p,
      ),
    );
  }

  // Selecting anything else closes the session first, so clicking another block commits what was
  // written and selects the new block, with nothing to confirm.
  const endSessionRef = useRef(endSession);
  endSessionRef.current = endSession;
  useEffect(
    () =>
      selectionStore.subscribe(() => {
        const session = sessionRef.current;
        if (!session) return;
        const anchor = selectionStore.get().selection;
        if (!anchor || anchor.projectId !== session.projectId || anchor.nodeId !== session.nodeId) endSessionRef.current();
      }),
    [],
  );

  /**
   * The canvas bundle, stable in identity and live in behaviour: see useLiveFactory. The function
   * below is re-run on every render, so it always closes over the current document.
   */
  const handlersFor = useLiveFactory<string, PreviewHandlers>((projectId) => {
    const anchor = sel();
    return {
      selectedId: anchor?.projectId === projectId ? anchor.nodeId : null,
      selectedIds: selectionStore.idsFor(projectId),
      editingId: editSession?.projectId === projectId ? editSession.nodeId : null,
      onStartEdit: (nodeId) => startSession(nodeId),
      onEditText: (nodeId, text) => updateSessionText(nodeId, text),
      onExitEdit: () => endSession(),
      onSelect: (nodeId, additive) => {
        setActiveProjectId(projectId);
        // Both of these publish to the selection store; the block that gained the highlight and the
        // block that lost it redraw themselves, and this editor does not render at all.
        if (!additive) selectionStore.select(projectId, nodeId);
        else selectionStore.toggle(projectId, nodeId);
      },
      onNodeDragStart: (nodeId) => {
        // Grabbing a block that is part of a multi-selection drags the whole selection; grabbing
        // anything else drags just that block, exactly as before.
        const ids = selectionStore.idsFor(projectId);
        const inSelection = ids.length > 1 && ids.includes(nodeId);
        dragStore.begin({ projectId, nodeId, ids: inSelection ? ids : [nodeId] });
      },
      onNodeDragOver: (nodeId, _s, place, pointer) => dragStore.over({ projectId, nodeId, place }, pointer),
      onNodeDrop: (nodeId, shiftKey, dataTransfer, place) => {
        dropOnNode(projectId, nodeId, shiftKey, dataTransfer, place);
        markDropped(nodeId);
      },
      droppedId,
      onDragEnd: () => dragStore.end(),
    };
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // Across a shadow boundary the event retargets to the host, so the element that is actually
      // focused is read from the composed path: otherwise typing inside a mounted section would look
      // like a shortcut pressed on the canvas.
      const el = composedTarget(event) as HTMLElement | null;
      if (el?.closest('[role="dialog"]')) return;
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable)
      ) {
        return;
      }
      const mod = event.metaKey || event.ctrlKey;
      const anchor = sel();
      if (event.key === "Enter" && !mod && anchor && !el?.closest("button")) {
        // Enter on a selected block starts writing in it. Double-click does the same on the canvas.
        event.preventDefault();
        startSession(anchor.nodeId);
        return;
      }
      if (mod && event.key.toLowerCase() === "s") { event.preventDefault(); saveProject(); return; }
      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      // Alt and an arrow moves the block among its siblings: the keyboard alternative to dragging,
      // and the only way to reorder without a pointer at all.
      if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown") && sel()) {
        event.preventDefault();
        moveSelection(event.key === "ArrowUp" ? -1 : 1);
        return;
      }
      if (mod && event.key.toLowerCase() === "d") {
        event.preventDefault();
        duplicateSelected();
        return;
      }
      if (mod && event.key.toLowerCase() === "g") {
        event.preventDefault();
        if (event.shiftKey) ungroupSelected();
        else groupSelected();
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (sel()) {
          event.preventDefault();
          deleteSelected();
        }
        return;
      }
      if (event.key === "Escape") {
        // Escape closes the chat first, and closing it never touches the selection: a person who
        // opened the pane to ask about a block should still have that block selected afterwards.
        if (chatOpen) {
          setChatOpen(false);
          return;
        }
        selectionStore.clear();
        closePreview();
        setExportOpen(false);
        setSettingsOpen(false);
        closePanels();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  /** Wrap the selected blocks in a container. One commit, so a single undo puts the page back. */
  function groupSelected() {
    const anchor = sel();
    if (!anchor) return;
    const project = live().find((p) => p.id === anchor.projectId);
    if (!project) return;
    const multi = multiNow();
    const ids = multi.length > 1 ? multi : [anchor.nodeId];
    const result = groupNodes(project.ast, ids, () => uid("grp"));
    if ("error" in result) { flash(result.error); return; }
    commit(live().map((p) => (p.id === project.id ? { ...p, ast: result.ast } : p)));
    selectionStore.select(project.id, result.groupId);
    flash(`Grouped ${result.count} blocks`);
  }

  /** Take a group apart: its children go back where it was, each one keeping its own styles. */
  function ungroupSelected() {
    const anchor = sel();
    if (!anchor) return;
    const project = live().find((p) => p.id === anchor.projectId);
    if (!project) return;
    const result = ungroupNode(project.ast, anchor.nodeId);
    if ("error" in result) { flash(result.error); return; }
    commit(live().map((p) => (p.id === project.id ? { ...p, ast: result.ast } : p)));
    selectionStore.selectMany(project.id, result.childIds);
    flash(`Ungrouped ${result.childIds.length} blocks`);
  }

  async function saveProject(quiet = false) {
    if (savingRef.current) return false;
    if (!projects.length) return true;
    savingRef.current = true;
    setSaveState("saving");
    setSaveError(null);
    const result = await saveProjects(projects, { activeProjectId, openIds, home });
    savingRef.current = false;
    if (!result.ok) {
      setSaveState("failed");
      setSaveError(result.error ?? "the save did not complete");
      setDirty(true);
      // A conflict is not a transient failure: autosave stays parked until the next edit or a reload.
      if (!quiet || result.conflict) flash(`Not saved: ${result.error ?? "the save did not complete"}`);
      return false;
    }
    setSaveState("saved");
    setDirty(false);
    setSavedAt(result.at ?? Date.now());
    setSavedWhere(result.where ?? null);
    if (!quiet) flash(result.where === "server" ? "Saved to the server" : "Saved");
    return true;
  }

  /**
   * What the selection-driven parts of the editor read. The object itself never changes, so passing
   * it down costs nothing; its fields are refreshed on every render of this component, which is what
   * lets a slot act on the latest document while redrawing only when the selection changes.
   */
  const apiRef = useRef<EditorApi | null>(null);
  apiRef.current = {
    projects,
    openProjectIds: openIds,
    activeProject,
    home,
    previewOpen,
    mobile,
    qeOpen,
    rightW,
    editSession,
    projectOf,
    nodeOf,
    nodesFor,
    setQeOpen,
    setSelection,
    setStyle,
    setStyleDeep,
    setProp,
    setName,
    moveSelected,
    moveGroup,
    transferSelectedTo,
    deleteSelected,
    duplicateSelected,
    groupSelected,
    ungroupSelected,
    removeWithGhost,
    replaceSelectedImage: (file: File) => void replaceSelectedImage(file),
    handlersFor,
    resizePanel,
    toggleAgent: () => setChatOpen((v) => !v),
  };
  const api = useMemo(() => new Proxy({} as EditorApi, { get: (_target, key) => (apiRef.current as EditorApi)[key as keyof EditorApi] }), []);

  const noopHandlers: PreviewHandlers = {
    selectedId: null,
    onSelect: () => {},
    onNodeDragStart: () => {},
    onNodeDragOver: () => {},
    onNodeDrop: () => {},
    onDragEnd: () => {},
  };

  if (phone.blocked) {
    return (
      <>
        <PhoneGate onPricing={() => setPricingOpen(true)} onContinue={phone.dismiss} />
        {pricingOpen && <PricingScreen onClose={() => setPricingOpen(false)} />}
      </>
    );
  }

  return (
      <TooltipProvider>
      <EditorApiProvider api={api}>
    <div dir={dir} className={`flex h-full flex-col overflow-x-clip bg-[var(--bg-0)] text-[color:var(--fg-1)] `}>
      <TopBar home={home} compact={mobile} onDownload={() => requestHome("template", true)} onOpenLibrary={() => { const next = !libraryOpen || libSection !== undefined; closePanels(); setLibSection(undefined); setLibraryOpen(next); }} onOpenCharacters={() => { const next = !libraryOpen || libSection !== "mascots"; closePanels(); setLibSection("mascots"); setLibraryOpen(next); }} onAgents={() => { closePanels(); setAgentsOpen(true); }} projectName={activeProject.name} pageLabel={String(activeProject.ast.props.view ?? activeProject.ast.props.view0 ?? "") || "Home"} onAddFrame={() => insertPreset("section")} onOpenInsert={() => setLibOpen((v) => !v)} onInsertText={() => insertPreset("text")} onInsertShape={() => insertPreset("card")} onExport={() => setExportOpen(true)} onCode={() => { closePanels(); setCodeOpen(true); }} onGuide={() => setGuideOpen(true)} onHome={() => requestHome("project")} projectCount={projects.length} onProjects={home ? undefined : () => requestHome("project")} onTemplates={home ? undefined : () => requestHome("template")} onSettings={() => { closePanels(); setSettingsOpen(true); }} onPricing={() => setPricingOpen(true)} onAgent={home ? undefined : () => setChatOpen((v) => !v)} agentOpen={chatOpen} onImport={() => setImportOpen(true)} userName={userName} />
      {home && (
        <HomeScreen
          onDeleteMany={deleteProjects}
          key={homeTab ?? "auto"}
          initialTab={homeTab}
          projects={visibleProjects}
          onOpen={(id) => { openProject(id); setSelection(null); setHome(false); }}
          onStart={startWith}
          downloadMode={downloadMode}
          onDownloadTemplate={downloadTemplate}
          onExitDownload={() => setDownloadMode(false)}
          onGuide={() => setGuideOpen(true)}
          onPricing={() => setPricingOpen(true)}
          onAdopt={adoptProject}
          onTemplates={() => requestHome("template", true)}
          onImport={() => setImportOpen(true)}
          onBlank={() => { createProject(); setHome(false); }}
        />
      )}
      {home && pickFor && (
        <div data-testid="pick-banner" dir="rtl" className="fixed inset-x-0 bottom-4 z-[65] mx-auto flex w-max max-w-[94vw] items-center gap-3 rounded-full border border-[color:var(--line-2)] bg-[var(--bg-3)] px-4 py-2 text-[length:var(--text-md)] text-[color:var(--fg-1)] shadow-[0_18px_50px_rgba(0,0,0,0.7)]">
          <span>اختر قالبًا، وسيوضع في المعاينة ثم ترجع تلقائيًا للمحرر</span>
          <button type="button" onClick={() => { setPickFor(null); setHome(false); }} className="rounded-full border border-[color:var(--line-2)] px-3 py-1 text-[length:var(--text-sm)] hover:bg-[var(--border)]">إلغاء</button>
        </div>
      )}
      {!mobile && <RightRail projects={visibleProjects} trash={trash} onRestore={restoreFromTrash} onServerRestored={() => flash("Restored")}
        onHome={(t) => requestHome(t)}
        onOpenProject={(id) => { openProject(id); setSelection(null); setHome(false); }}
        onPricing={() => setPricingOpen(true)}
        onAgents={() => { closePanels(); setSettingsOpen(false); setHome(false); setAgentsOpen(true); }}
        onSettings={() => { closePanels(); setSettingsOpen(true); }} />}
      <NoticeGate onGuide={() => setGuideOpen(true)} />
      {guideOpen && <GuidePanel onClose={() => setGuideOpen(false)} />}
      {approval && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex justify-center px-4">
          <div className="pointer-events-auto">
            <PermissionPromptCard
              toolName={approval.toolName}
              decision={approval.decision}
              summary={approval.summary}
              onAllowOnce={() => settleApproval(approval.id, true)}
              onDeny={() => settleApproval(approval.id, false)}
            />
          </div>
        </div>
      )}
      {!mobile && !home && (
        <GhostHandTour
          completedByAction={toured}
          fromLabel={seeded ? "Site A" : undefined}
          toLabel={seeded ? "Site B" : undefined}
          onDismiss={() => setToured(true)}
        />
      )}
      {!mobile && !home && agentCursor.cursor.trail.length > 0 && (
        <>
          <button
            type="button"
            data-testid="agent-steps-toggle"
            onClick={() => setStepsOpen((v) => !v)}
            title="What the agent has done in this run"
            style={{ position: "fixed", insetInlineStart: 12, bottom: 64, zIndex: 71 }}
            className="flex h-[26px] items-center gap-1.5 rounded-full border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2.5 text-[length:var(--text-xs)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]"
          >
            <span aria-hidden className="h-[6px] w-[6px] rounded-full bg-[var(--accent)]" />
            {agentCursor.cursor.trail.length} {agentCursor.cursor.trail.length === 1 ? "step" : "steps"}
          </button>
          <AgentActivityDrawer
            open={stepsOpen}
            items={agentCursor.cursor.trail}
            running={agentCursor.cursor.visible}
            onPause={() => agentCursor.pause("paused from the step list")}
            onResume={() => agentCursor.resume()}
            onStop={() => { agentCursor.stop(); setStepsOpen(false); }}
            onRollback={() => { undo(); setStepsOpen(false); }}
            onClose={() => setStepsOpen(false)}
          />
        </>
      )}
      {perfOn() && <PerfOverlay />}
      <LiveAgentBadge />
      <AgentGhostCursor state={agentCursor.cursor} position={ghostAt} />
      {!mobile && !home && <BlockOverlay projectId={activeProject.id} onResize={resizeSelection} onMove={moveSelection} />}
      {!mobile && <CrewBar projectId={activeProject.id} />}
      <AgentSync projects={projects} onPull={pullFromApi} />
      <div className="relative flex min-h-0 flex-1">
        {leaveAsk && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60" role="dialog" aria-label="Save changes?" data-testid="leave-dialog">
            <div className="w-[380px] rounded-[var(--radius-lg)] border border-[var(--bg-hover)] bg-[var(--bg-2)] p-5 shadow-2xl">
              <div className="text-[length:var(--text-xl)] font-semibold text-[color:var(--fg-1)]">Save changes?</div>
              <p className="mt-1.5 text-[length:var(--text-md)] leading-relaxed text-[color:var(--fg-3)]">You have unsaved changes in this project. Save them before you leave, or discard them.</p>
              <div className="mt-4 flex gap-2">
                <button type="button" data-testid="leave-save" onClick={async () => { const t = leaveAsk; const ok = await saveProject(); if (!ok) return; setLeaveAsk(null); setHomeTab(t); goHome(); }} className="h-[34px] flex-1 rounded-[var(--radius-sm)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[length:var(--text-md)] font-semibold text-[color:var(--bg-0)]">Yes, save</button>
                <button type="button" data-testid="leave-discard" onClick={() => { const t = leaveAsk; discardChanges(); setLeaveAsk(null); setHomeTab(t); goHome(); }} className="h-[34px] flex-1 rounded-[var(--radius-sm)] border border-[#3a2a2a] text-[length:var(--text-md)] text-[color:var(--danger)] hover:bg-[var(--danger)]">No, discard</button>
                <button type="button" data-testid="leave-cancel" onClick={() => setLeaveAsk(null)} className="h-[34px] rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] px-3 text-[length:var(--text-md)] text-[color:var(--fg-2)]">Cancel</button>
              </div>
            </div>
          </div>
        )}
        {pendingMigration && (
          <MigrationReport
            a={pendingMigration.sides[0]}
            b={pendingMigration.sides[1]}
            mode={pendingMigration.mode}
            placement={pendingMigration.placement}
            onApply={applyPendingMigration}
            onCancel={() => setPendingMigration(null)}
          />
        )}
        <SettingsScreen project={activeProject} visible={settingsOpen} onClose={() => setSettingsOpen(false)} onAgents={() => { setSettingsOpen(false); setAgentsOpen(true); }} />
        {agentsOpen && <AgentsScreen project={activeProject} onInsert={(n, l) => { setAgentsOpen(false); insertLibraryNode(n, l); }} onPull={(ast) => pullFromApi(activeProject.id, ast)} onClose={() => setAgentsOpen(false)} />}
        {pricingOpen && <PricingScreen onClose={() => setPricingOpen(false)} />}
        <div className={mobile ? `fixed inset-x-0 bottom-[56px] top-12 z-30 bg-[var(--bg-2)] [&_aside]:!w-full [&_aside]:!min-w-0 ${sheet === "build" ? "" : "hidden"}` : "relative flex-none transition-[width] duration-[var(--motion-panel)] ease-out"} style={mobile ? undefined : { width: libOpen ? leftW : 0 }} data-testid="library-wrap">
          <div className="flex h-full w-full overflow-hidden" aria-hidden={mobile ? sheet !== "build" : !libOpen} inert={mobile ? sheet !== "build" : !libOpen}>
        <ControlsPanel
          width={leftW}
          onResizeStart={resizePanel("left")}
          onReorderNode={reorderNode}
          onReorderNodes={reorderNodes}
          onTreeDragStart={treeDragStart}
          onTreeDragEnd={() => dragStore.end()}
          projects={projects}
          activeProjectId={activeProjectId}
          onSelectProject={(id) => {
            openProject(id);
            setSelection(null);
          }}
          onSelectNodes={(ids) => {
            if (!ids.length) { selectionStore.clear(); return; }
            selectionStore.selectMany(activeProjectId, ids);
          }}
          onInsertPreset={(id) => { insertPreset(id); if (mobile) setSheet(null); }}
          theme={themeOf(activeProject)}
          onThemeChange={setTheme}
          onPalette={setPalette}
          onRecolor={recolor}
          onReplaceText={replaceText}
        />
          </div>
          {!mobile && <button
            onClick={toggleLib}
            aria-label={libOpen ? "Hide components panel" : "Show components panel"}
            aria-expanded={libOpen}
            title={libOpen ? "Hide components panel" : "Show components panel"}
            data-testid="library-toggle"
            className="absolute -right-3 top-1/2 z-30 flex h-[44px] w-[22px] -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-panel)] text-[color:var(--fg-2)] shadow-lg hover:border-[color:var(--line-2)] hover:text-white"
          >
            <span className="inline-block transition-transform duration-[var(--motion-panel)]" style={{ transform: libOpen ? "rotate(90deg)" : "rotate(-90deg)" }}><Icon name="chevron" size={14} /></span>
          </button>}
        </div>
        {versionsOpen && (
          <VersionsPanel
            project={activeProject}
            versions={versions}
            onSaveVersion={saveVersion}
            onRestore={restoreVersion}
            onClose={() => setVersionsOpen(false)}
          />
        )}
        {projectsOpen && <div className="fixed inset-0 z-20" onMouseDown={() => setProjectsOpen(false)} />}
        {projectsOpen && (
          <ProjectsPanel
            projects={projects}
            openProjectIds={openIds}
            activeProjectId={activeProject.id}
            onOpen={(id) => {
              openProject(id);
              setSelection(null);
              setProjectsOpen(false);
            }}
            onNew={createProject}
            onImport={() => setImportOpen(true)}
            onRename={renameProject}
            onDuplicate={duplicateProject}
            onDelete={deleteProject}
            onClose={() => setProjectsOpen(false)}
            onPull={(pid, ast, name) => setProjects((prev) => prev.map((x) => (x.id === pid ? { ...x, ast, name: name ? name.slice(0, 80) : x.name } : x)))}
          />
        )}
        {libraryOpen && (
          <Library
            key={libSection ?? "x"}
            initialSection={libSection}
            project={activeProject}
            projects={projects}
            onInsert={insertLibraryNode}
            onPreset={insertPreset}
            onPull={(ast) => pullFromApi(activeProject.id, ast)}
            onApplyFont={applyFont}
            onClose={() => setLibraryOpen(false)}
          />
        )}
        <Canvas
          projects={mobile ? [activeProject] : openIds.map((id) => projects.find((x) => x.id === id)).filter((x): x is ForgeProject => Boolean(x)).length ? openIds.map((id) => projects.find((x) => x.id === id)).filter((x): x is ForgeProject => Boolean(x)) : projects.slice(0, MAX_OPEN_PROJECTS)}
          activeProjectId={activeProjectId}
          onAddFirstSection={() => setLibraryOpen(true)}
          onCloseProject={closeCanvasProject}
          onAddFrame={() => insertPreset("section")}
          hidden={home}
          onSelectProject={openProject}
          onOpenCode={(id) => { closePanels(); openProject(id); setSelection(null); setCodeProjectId(id); }}
          allProjects={projects}
          onReplaceSlot={(oldId, newId) => {
            setOpenIds((prev) => {
              const cur = prev.length ? prev : projects.slice(0, MAX_OPEN_PROJECTS).map((x) => x.id);
              if (cur.includes(newId)) return cur.map((x) => (x === oldId ? newId : x === newId ? oldId : x));
              return cur.map((x) => (x === oldId ? newId : x));
            });
            setActiveProjectId(newId);
            setSelection(null);
          }}
          onUndo={undo}
          onRedo={redo}
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          device={device}
          onDeviceChange={setDevice}
          zoom={zoom}
          onZoomChange={setZoom}
          handlersFor={handlersFor}
          onMarqueeSelect={(projectId, ids) => {
            setActiveProjectId(projectId);
            if (!ids.length) { selectionStore.clear(); return; }
            selectionStore.selectMany(projectId, ids, ids[0]);
          }}
          onFrameDrop={dropOnFrame}
          onRenameProject={renameProject}
          onDuplicateProject={duplicateProject}
          onDeleteProject={deleteProject}
          compact={mobile}
          onInsertChar={insertLibraryNode}
          onApplyCharacter={(patch, label) => { const anchor = sel(); applyCharacterPatch(activeProjectId, anchor && anchor.projectId === activeProjectId ? anchor.nodeId : null, patch, label); }}
          onChoosePlatform={(id) => { setPickFor(id); setHomeTab("template"); setHome(true); }}
          onScaleChange={setFitScale}
          selectionActions={<SelectionActionsSlot />}
          templates={TEMPLATE_CATALOG}
          onPickTemplate={(oldId, tplId) => {
            const t = TEMPLATE_CATALOG.find((x) => x.id === tplId);
            if (!t) return;
            void (async () => {
            const build = await loadTemplateBuild(tplId);
            if (!build) return;
            const existing = projects.find((x) => x.name === t.name);
            const project: ForgeProject = existing ?? { id: uid("proj"), name: t.name, ast: build() };
            if (!existing) commit([...projects, project]);
            const ordered = openIds.map((id) => projects.find((x) => x.id === id)).filter((x): x is ForgeProject => Boolean(x));
            const shown = (ordered.length ? ordered : projects.slice(0, MAX_OPEN_PROJECTS)).map((x) => x.id);
            let nextIds: string[];
            if (!shown.includes(oldId)) nextIds = promoteOpenProject(shown, project.id).openIds;
            else if (shown.includes(project.id)) nextIds = shown.map((x) => (x === oldId ? project.id : x === project.id ? oldId : x));
            else nextIds = shown.map((x) => (x === oldId ? project.id : x));
            setOpenIds(nextIds);
            setActiveProjectId(project.id);
            setSelection(null);
            flash(`${t.name} added as a new project`);
            })();
          }}
        />
        {ghost && (
        <GhostSlot>
        {ghost.node.type === "Image" ? (
          <>
            <input ref={ghostFileRef} data-testid="ghost-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void placeImage(f); e.currentTarget.value = ""; }} />
            <button type="button" data-testid="add-back" onClick={() => ghostFileRef.current?.click()} aria-label="Place an image here" title="Place image"
              className="fixed z-[45] flex flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] border-2 border-dashed border-[color:var(--fg-4)] bg-[var(--bg-2)]/90 text-[length:var(--text-sm)] text-[color:var(--fg-1)] hover:border-white" style={{ left: ghost.left, top: ghost.top, width: Math.min(ghost.w, 420), height: Math.min(ghost.h, 320) }}>
              <span className="text-[22px] leading-none">+</span>Place image</button>
          </>
        ) : (
          <button type="button" data-testid="add-back" onClick={addBack} aria-label="Add text here" title="Add text"
            className="fixed z-[45] flex h-[30px] items-center gap-1.5 rounded-[var(--radius-md)] border border-dashed border-[color:var(--fg-4)] bg-[var(--bg-2)]/90 px-3 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-white hover:text-white" style={{ left: ghost.left, top: ghost.top, minWidth: Math.min(ghost.w, 360) }}>
            <span className="text-[length:var(--text-xl)] leading-none">+</span> {ghost.node.type === "Text" || ghost.node.type === "Heading" ? "Add text" : "Add back"}</button>
        )}
        </GhostSlot>
        )}
        <QuickEditSlot />
        <div className={mobile ? `fixed inset-x-0 bottom-[56px] top-12 z-30 bg-[var(--bg-2)] [&_aside]:!w-full [&_aside]:!min-w-0 ${sheet === "props" ? "" : "hidden"}` : "contents"}>
        <RightPanelSlot />
        </div>
        {chatOpen && !mobile && (
          <AgentChat
            agentName={crew[0]?.name ?? "Agent"}
            agentKind={crew[0] ? (crew[0].kind === "claude" ? "Anthropic" : crew[0].kind === "chatgpt" ? "OpenAI" : "Any agent") : "Not connected"}
            rightInset={rightW}
            context={{ projectId: activeProject.id, projectName: activeProject.name, page: String(activeProject.ast.props.view ?? activeProject.ast.props.view0 ?? "") || "Home" }}
            toolContext={() => {
              const sel = selectionStore.get();
              return {
                projects,
                activeProject,
                page: String(activeProject.ast.props.view ?? activeProject.ast.props.view0 ?? "") || "Home",
                selection: sel?.selection ? [sel.selection.nodeId, ...sel.multi] : [],
                revision: history.past.length + history.future.length,
                // An agent intent goes through the same commit as a button press: one history entry,
                // one undo step, and the status bar treats it as an unsaved change like any other.
                newProject: (name) => {
                  try {
                    const project = blankSkeleton(name.slice(0, 60) || `Untitled ${liveProjects.current.length + 1}`, liveProjects.current.length + 1, liveProjects.current.map((p) => p.id));
                    commit([...liveProjects.current, project]);
                    liveActiveId.current = project.id;
                    openProject(project.id);
                    selectionStore.select(project.id, project.ast.id);
                    flash("Agent · New project");
                    return { ok: true as const, id: project.id, name: project.name };
                  } catch (error) {
                    return { ok: false as const, error: error instanceof Error ? error.message : "the project could not be created" };
                  }
                },
                commit: (label, change) => {
                  const current = liveProjects.current.find((p) => p.id === liveActiveId.current) ?? liveProjects.current[0];
                  if (!current) return { ok: false as const, error: "the open project is gone" };
                  const next = change(current.ast);
                  if ("error" in next) return { ok: false as const, error: next.error };
                  if (next === current.ast) return { ok: false as const, error: "that changed nothing" };
                  commit(liveProjects.current.map((p) => (p.id === current.id ? { ...p, ast: next } : p)));
                  flash(`Agent \u00b7 ${label}`);
                  return { ok: true as const };
                },
                select: (ids: string[]) => {
                  if (!ids.length) selectionStore.clear();
                  else selectionStore.selectMany(activeProject.id, ids, ids[0]);
                },
              };
            }}
            describeNodes={(ids) => {
              const pathOf = (id: string) => {
                const names: string[] = [];
                let cur = findParent(activeProject.ast, id);
                for (let i = 0; i < 4 && cur; i++) {
                  names.unshift(`${cur.type} "${cur.name}"`);
                  cur = findParent(activeProject.ast, cur.id);
                }
                return names.join(" > ");
              };
              return ids.slice(0, 8).flatMap((id) => {
                const n = nodeOf(id);
                if (!n) return [];
                const text = typeof n.props.text === "string" ? n.props.text.slice(0, 160) : undefined;
                return [{ id, type: n.type, name: n.name, path: pathOf(id), ...(text ? { text } : {}) }];
              });
            }}
            onClose={() => setChatOpen(false)}
          />
        )}
      </div>
      {importOpen && (
        <ImportDialog
          onClose={() => setImportOpen(false)}
          onTemplate={(template) => { setImportOpen(false); startWith({ kind: "template", name: template.name, node: template.node }); }}
          onImported={async (name, dir, importedFiles, importedCodeFiles, importedCodeFileIssues, importedCodeFilesOmitted, scanTruncated) => {
            const attachProject = (ast: ForgeNode, rawFiles: unknown, rawIssues: unknown, openCodeOnly = false) => {
              const sourceFiles = sanitizeProjectCodeFiles(rawFiles ?? {});
              const sourceIssues = sanitizeProjectCodeIssues(rawIssues ?? {});
              if (!sourceFiles || !sourceIssues) return { ok: false as const, message: "The imported source-file list could not be validated; the files remain available from Browse files." };
              const paths = Object.keys(sourceFiles.files);
              if (paths.some((filePath) => Object.hasOwn(sourceIssues, filePath)) || paths.length + Object.keys(sourceIssues).length > 4000) {
                return { ok: false as const, message: "The imported source-file list exceeded its project limits; the files remain available from Browse files." };
              }
              const existingCodeBytes = live().reduce((total, entry) => total + (sanitizeProjectCodeFiles(entry.codeFiles ?? {})?.bytes ?? 0), 0);
              if (existingCodeBytes + sourceFiles.bytes > MAX_CODE_BYTES_PER_SESSION) {
                return { ok: false as const, message: "There is not enough saved Code-file space in this session for the complete import. The original files remain available from Browse files." };
              }
              const project = sanitizeProject({
                id: newProjectId(live().map((entry) => entry.id)),
                name: name.slice(0, 80) || "Imported project",
                ast,
                theme: DEFAULT_THEME,
                codeFiles: sourceFiles.files,
                codeFileIssues: sourceIssues,
              });
              commit([...live(), project]);
              openProject(project.id);
              setSelection(null);
              setHome(false);
              setImportOpen(false);
              if (openCodeOnly) setCodeProjectId(project.id);
              return { ok: true as const, project, sourceFiles, sourceIssues };
            };
            try {
              const response = await fetch("/api/v1/import", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ session: sessionId(), action: "canvas", dir, codeFiles: importedCodeFiles, codeFileIssues: importedCodeFileIssues }),
              });
              const converted = (await response.json()) as { ok?: boolean; ast?: ForgeNode; entryPath?: string; nodes?: number; warnings?: string[]; message?: string; codeFiles?: Record<string, string>; codeFileIssues?: Record<string, CodeFileIssue>; codeFilesOmitted?: number };
              const conversionSucceeded = response.ok && converted.ok === true && Boolean(converted.ast);
              const ast = conversionSucceeded ? converted.ast! : blankSkeleton(name, 0, live().map((entry) => entry.id)).ast;
              const attached = attachProject(ast, converted.codeFiles ?? importedCodeFiles, converted.codeFileIssues ?? importedCodeFileIssues, !conversionSucceeded);
              if (!attached.ok) return attached;
              const warningCount = converted.warnings?.length ?? 0;
              const omittedCount = converted.codeFilesOmitted ?? 0;
              const project = attached.project;
              flash(conversionSucceeded
                ? `${project.name} opened on the canvas · ${converted.nodes ?? 0} editable blocks · ${Object.keys(attached.sourceFiles.files).length} source files in Code${omittedCount ? ` · ${omittedCount} files need attention in Code (see their paths and reasons)` : ""}${scanTruncated ? ` · scan stopped at ${importedFiles.length} paths; additional files may be missing` : ""}${warningCount ? ` · ${warningCount} parts simplified` : ""}`
                : `${project.name} opened in Code-only mode · ${converted.message ?? "The visual page could not be converted"} · ${Object.keys(attached.sourceFiles.files).length} editable text files preserved${Object.keys(attached.sourceIssues).length ? ` · ${Object.keys(attached.sourceIssues).length} other paths are listed with reasons` : ""}${scanTruncated ? ` · scan stopped at ${importedFiles.length} paths` : ""}`);
              return { ok: true };
            } catch (error) {
              const ast = blankSkeleton(name, 0, live().map((entry) => entry.id)).ast;
              const attached = attachProject(ast, importedCodeFiles, importedCodeFileIssues, true);
              if (!attached.ok) return attached;
              flash(`${attached.project.name} opened in Code-only mode · ${error instanceof Error ? error.message : "Canvas conversion could not be completed"} · ${Object.keys(attached.sourceFiles.files).length} editable text files preserved`);
              return { ok: true };
            }
          }}
        />
      )}
      {mobile ? (
        <MobileBar sheet={sheet} onSheet={(v) => setSheet(v)} saveState={saveState} dirty={dirty} onSave={saveProject} onPreview={() => setPreviewOpen(true)} onHome={() => requestHome("project")} />
      ) : home ? null : (
      <BottomBar
        device={device}
        onDeviceChange={setDevice}
        zoom={zoom}
        onZoomChange={setZoom}
        effectiveScale={zoom * fitScale}
        onPreview={() => setPreviewOpen(true)}
        onSave={saveProject}
        saveState={saveState}
        dirty={dirty}
        saveError={saveError}
        savedAt={savedAt}
        savedWhere={savedWhere}
        autosave={autosave}
        onToggleAutosave={toggleAutosave}
        folderName={folderLabel(activeProject.folderPath)}
        onLinkFolder={linkFolder}
        linkingFolder={linkingFolder}
        linkError={linkError}
        onVersions={() => {
          const next = !versionsOpen;
          closePanels();
          setVersionsOpen(next);
        }}
      />
      )}

      {exportOpen && (
        <ExportDialog project={activeProject} onClose={() => setExportOpen(false)} />
      )}

      {codeOpen && !home && (
        <ProjectCodePanel
          key={codeProjectId ?? activeProject.id}
          projects={projects}
          openProjectIds={openIds}
          initialProjectId={codeProjectId ?? activeProject.id}
          onClose={() => setCodeProjectId(null)}
          onSelectProject={(id) => { openProject(id); setSelection(null); }}
          onNotice={flash}
          saveState={saveState}
          savedWhere={savedWhere}
          onUpdateCodeFiles={(id, codeFiles) => {
            const current = liveProjects.current.find((entry) => entry.id === id);
            if (!current) return false;
            const next = liveProjects.current.map((entry) => entry.id === id ? { ...current, codeFiles } : entry);
            liveProjects.current = next;
            setProjects(next);
            markDirty();
            return true;
          }}
          onSyncProject={(id, expectedProject, updatedProject, changedNodes) => {
            const current = liveProjects.current.find((entry) => entry.id === id);
            if (!current || current.ast !== expectedProject.ast || current.codeFiles !== expectedProject.codeFiles) return false;
            commit(liveProjects.current.map((entry) => entry.id === id ? { ...current, ...updatedProject } : entry));
            flash(`${changedNodes} code change${changedNodes === 1 ? "s" : ""} applied to ${current.name}`);
            return true;
          }}
        />
      )}

      <div aria-hidden={!previewOpen} className={previewOpen ? "fixed inset-0 z-[80] flex flex-col bg-[var(--bg-0)]" : "hidden"}>
          <div className="flex h-14 flex-none items-center gap-3 border-b border-[color:var(--line-1)] px-4">
            <span className="truncate text-[length:var(--text-sm)] text-[color:var(--fg-2)]">{activeProject.name} · preview</span>
            <div role="tablist" aria-label="Preview mode" className="flex items-center rounded-[var(--radius-md)] border border-[color:var(--line-3)] bg-[var(--bg-2)] p-0.5">
              <button type="button" role="tab" aria-selected={previewTab === "design"} data-testid="preview-design-tab" onClick={() => setPreviewTab("design")} className={`rounded-[5px] px-3 py-1.5 text-[11.5px] ${previewTab === "design" ? "bg-[var(--bg-raised)] text-[var(--fg-1)]" : "text-[var(--fg-3)] hover:text-[var(--fg-1)]"}`}>Design</button>
              <button type="button" role="tab" aria-selected={previewTab === "source"} data-testid="preview-source-tab" onClick={() => setPreviewTab("source")} className={`rounded-[5px] px-3 py-1.5 text-[11.5px] ${previewTab === "source" ? "bg-[var(--bg-raised)] text-[var(--fg-1)]" : "text-[var(--fg-3)] hover:text-[var(--fg-1)]"}`}>Run Code</button>
            </div>
            <button
              onClick={closePreview}
              aria-label="Close preview and return to the editor (Escape)"
              title="Close preview and return to the editor"
              className="ml-auto flex h-[46px] flex-none items-center gap-2.5 rounded-[var(--radius-md)] border border-[color:var(--line-3)] bg-[var(--bg-3)] px-6 text-[13.5px] font-medium text-[color:var(--fg-1)] hover:border-[color:var(--fg-1)] hover:bg-[var(--bg-raised)]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
              Close preview
              <kbd className="rounded border border-[color:var(--line-3)] bg-[var(--bg-2)] px-1.5 py-0.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Esc</kbd>
            </button>
          </div>
          <div className="flex min-h-0 flex-1 overflow-auto">
            {previewTab === "design" && <div className="flex min-h-0 flex-1"><PreviewFrame node={activeProject.ast} handlers={noopHandlers} interactive /></div>}
            <div className={previewTab === "source" ? "flex min-h-0 flex-1" : "hidden"}>
              <ProjectRuntimePreview project={activeProject} stopRef={runtimePreviewStop} onNodeClick={resolvePreviewClick} onNodeEdit={writeLinkedEdit} />
            </div>
          </div>
      </div>

      <Toaster
        message={toast}
        actionLabel={toastAction?.label}
        onAction={toastAction?.onAction}
        onClose={() => { setToast(null); setToastAction(null); }}
      />

      <div className={`pointer-events-none fixed bottom-2.5 right-3 z-[70] text-[length:var(--text-xs)] tracking-wide text-[#5c5c66] ${mobile ? "hidden" : ""}`}>
        b{FORGE_BUILD}
      </div>
    </div>
      </EditorApiProvider>
    </TooltipProvider>
  );
}
