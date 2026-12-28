"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ExportDialog } from "./ExportDialog";
import type { Device, ForgeProject } from "@/lib/ast/types";
import { countNodes, findNode } from "@/lib/ast/ops";
import { PreviewFrame, type PreviewHandlers } from "./Preview";
import { dragAlt, dragNodeId, dragProjectId, dragStore, dropTarget as readDropTarget, isDragging } from "@/lib/editor/dragStore";
import { MAX_OPEN_PROJECTS } from "@/lib/editor/openProjects";
import { Icon } from "./Icon";
import { AssetBrowser } from "./AssetBrowser";
import { catChips, TEMPLATE_CAT_LABELS, templateItems } from "@/lib/assets/catalog";
import { previewResponsiveCss } from "@/lib/ast/responsive";
import { Frame, Lazy, TemplateThumb } from "./HomeScreen";
import { TEMPLATE_CATALOG } from "@/lib/ast/templates/catalog";
import { PACKS, PACK_FAMILIES, packNode, SKINS } from "@/lib/ast/mascotPacks";
import { CHARS2D, CHAR2D_GROUPS, charNode } from "@/lib/ast/characters";
import { ANIMS } from "@/lib/ast/character";
import type { ForgeNode } from "@/lib/ast/types";
import { Code2, Hand, MessageSquare, MousePointer2, Plus, Redo2, SquareDashed, Sun, Undo2 } from "lucide-react";

/** Templates are laid out for a full-width page. In a narrower frame they are scaled down to fit instead of clipping. */
const DESIGN_WIDTH = 1200;
function FitBox({ children, enabled, onScale }: { children: React.ReactNode; enabled: boolean; onScale?: (scale: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number; cw: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    /**
     * Reading scrollWidth forces the browser to lay the page out before it answers, so this is the one
     * expensive read here. A mutation observer on the whole subtree fires on every character typed in
     * a block, and each of those used to cost a layout: now every trigger lands in the same frame and
     * the read happens once, and a read that finds the same numbers changes nothing.
     */
    let frame = 0;
    let last = { w: -1, h: -1, cw: -1 };
    const read = () => {
      frame = 0;
      const i = inner.current;
      const w = el.clientWidth;
      const h = el.clientHeight;
      const cw = i ? Math.max(i.scrollWidth, w < 520 ? 820 : DESIGN_WIDTH) : DESIGN_WIDTH;
      if (w === last.w && h === last.h && cw === last.cw) return;
      last = { w, h, cw };
      setBox({ w, h, cw });
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(read);
    };
    read();
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    if (inner.current) ro.observe(inner.current);
    // Only a change in the page's own children can change its width: watching attributes and text
    // nodes as well would report every keystroke for a number that cannot have moved.
    const mo = new MutationObserver(schedule);
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);
  const base = box && box.w < 520 ? 820 : DESIGN_WIDTH;
  const design = box ? Math.max(base, Math.min(box.cw, 1600)) : base;
  const fit = enabled && box && box.w > 0 ? Math.min(1, box.w / design) : 1;
  useEffect(() => { onScale?.(Math.round(fit * 1000) / 1000); }, [fit, onScale]);
  return (
    <div ref={ref} className="h-full w-full overflow-hidden">
      {fit < 1 && box ? (
        <div style={{ transform: `scale(${fit})`, transformOrigin: "0 0", width: box.w / fit, height: box.h / fit }}>
          <div ref={inner} style={{ width: "100%", height: "100%" }}>{children}</div>
        </div>
      ) : (
        <div ref={inner} className="h-full w-full">{children}</div>
      )}
    </div>
  );
}

type PTab = "plat" | "char" | "skin" | "anim" | "mine";
const TAB_LABEL: Record<PTab, string> = { plat: "Platform", char: "Characters", skin: "Skins", anim: "Animations", mine: "Mine" };
const ANIM_HINT: Record<string, string> = { idle: "Gentle bob", wave: "Waves hello", dance: "Dances", walk: "Walks in place", run: "Runs", jump: "Jumps", spin: "Spins", clap: "Claps", nod: "Nods yes", shake: "Shakes no", float: "Floats", wobble: "Wobbles", bounce: "Bounces", flex: "Flexes", sway: "Sways", kick: "Kicks", hop: "Hops", bow: "Bows", cheer: "Cheers", sleepy: "Dozes off", punch: "Shadow boxes", salute: "Salutes", twirl: "Twirls", moonwalk: "Moonwalks", none: "Holds still" };
function DragHint({ text }: { text: string }) { return <p className="px-4 pb-2 text-[length:var(--text-sm)] leading-[1.5] text-[color:var(--fg-3)]">{text}</p>; }

function ProjectPicker({ currentId, currentName, projects, onProject, onPlatform, onInsertChar, onSkin, onAnim }: { currentId: string; currentName: string; projects: { id: string; name: string; ast: ForgeProject["ast"] }[]; onProject: (id: string) => void; onPlatform: (templateId: string) => string; onInsertChar: (node: ForgeNode, label: string) => void; onSkin: (props: Record<string, string>, label: string) => void; onAnim: (anim: string, label: string) => void }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PTab>("plat");
  const [fam, setFam] = useState("all");
  const [q, setQ] = useState("");
  const [last, setLast] = useState("");
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [open]);
  useEffect(() => { const h = (e: Event) => { const t = (e as CustomEvent<string | undefined>).detail; if (t) setTab(t as PTab); setOpen((v) => (t ? true : !v)); }; window.addEventListener("forge-open-picker", h); const c = () => { setTab("char"); setOpen(true); }; window.addEventListener("forge-open-characters", c); return () => { window.removeEventListener("forge-open-picker", h); window.removeEventListener("forge-open-characters", c); }; }, []);
  const tabBtn = (id: PTab) => (
    <button type="button" key={id} data-testid={`sp-tab-${id}`} onClick={() => setTab(id)} className={`h-[30px] flex-1 whitespace-nowrap rounded-[var(--radius-md)] px-1 text-[length:var(--text-sm)] font-medium ${tab === id ? "bg-[var(--bg-4)] text-white" : "text-[color:var(--fg-3)] hover:text-white"}`}>{TAB_LABEL[id]}</button>
  );
  const drag = (mime: string, payload: unknown) => ({ draggable: true, onDragStart: (e: React.DragEvent<Element>) => { e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData(mime, JSON.stringify(payload)); e.dataTransfer.setData("text/plain", "forge"); } });
  const ql = q.trim().toLowerCase();
  const tpls = TEMPLATE_CATALOG.filter((t) => !ql || (t.name + " " + t.categoryLabel).toLowerCase().includes(ql));
  const packs = PACKS.filter((p) => fam === "all" || p.kind === fam);
  const flats = CHARS2D.filter((c) => fam === "all" || fam === `g:${c.group}`);
  return (
    <>
      <aside aria-hidden={!open} inert={!open} data-testid="picker-drawer" onClick={(e) => e.stopPropagation()}
        className={`fixed right-0 top-0 z-[90] flex h-full w-[min(360px,92vw)] flex-col border-l border-[var(--border)] bg-[var(--bg-2)] shadow-[-20px_0_50px_rgba(0,0,0,0.45)] transition-transform duration-[var(--motion-panel)] ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex flex-none items-center justify-between px-4 pb-2 pt-4">
          <p className="text-[length:var(--text-xl)] font-semibold text-[color:var(--fg-1)]">Side picker</p>
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="h-[28px] w-[28px] rounded-[var(--radius-md)] text-[length:var(--text-2xl)] text-[color:var(--fg-3)] hover:bg-[var(--bg-4)] hover:text-white">×</button>
        </div>
        <div className="mx-4 mb-3 flex flex-none gap-1 rounded-[var(--radius-md)] bg-[var(--bg-3)] p-1">{(["plat", "char", "skin", "anim", "mine"] as PTab[]).map(tabBtn)}</div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-6">
          {open && tab === "plat" && (
            <AssetBrowser
              items={templateItems()}
              kinds={["template"]}
              cats={catChips(templateItems(), TEMPLATE_CAT_LABELS)}
              searchPlaceholder="Search templates"
              emptyTitle="No template matches"
              emptyBody="Try another word, or clear the search to see them all."
              onPick={(item) => setLast(onPlatform(item.id.replace("tpl:", "")))}
              renderThumb={(item) => <Lazy h={130}>{() => <TemplateThumb id={item.id.replace("tpl:", "")} width={330} height={130} scale={0.28} />}</Lazy>}
            />
          )}
          {open && tab === "char" && (<>
            <DragHint text="Drag a character onto a preview and it lands where you drop it, already animated. Tap to add it to the selected spot." />
            <div className="flex flex-wrap gap-1 px-4 pb-3">
              {[{ id: "all", label: "All" }, ...CHAR2D_GROUPS.map((g) => ({ id: `g:${g}`, label: g })), ...PACK_FAMILIES.map((f) => ({ id: f.id, label: `3D ${f.label}` }))].map((f) => (
                <button type="button" key={f.id} onClick={() => setFam(f.id)} className={`rounded-full border px-2.5 py-[3px] text-[length:var(--text-sm)] ${fam === f.id ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-2)]" : "border-[color:var(--line-1)] text-[color:var(--fg-2)] hover:border-[color:var(--line-3)]"}`}>{f.label}</button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 px-4">
              {flats.map((c) => (
                <button type="button" key={c.id} data-testid="sp-char-item" title={`${c.name}. ${c.credit}`} {...drag("application/x-forge-json", charNode(c))} onClick={() => onInsertChar(charNode(c), c.name)} className="overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-3)] text-start hover:border-[color:var(--line-3)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/characters/${c.id}.${c.animated ? "svg" : "png"}`} alt={c.name} loading="lazy" draggable={false} className="forge-keep block h-[84px] w-full object-contain" />
                  <span className="block truncate px-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-2)]">{c.name}</span>
                  <span className="block truncate px-1.5 pb-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{c.group === "SDEX Plush" ? "SDEX original" : c.credit.replace("Style inspired by ", "").replace(/\. Design belongs to /, " / ")}</span>
                </button>
              ))}
              {!fam.startsWith("g:") && packs.map((p) => (
                <button type="button" key={p.id} data-testid="sp-char-item" title={p.name} {...drag("application/x-forge-json", packNode(p))} onClick={() => onInsertChar(packNode(p), p.name)} className="overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-3)] hover:border-[color:var(--line-3)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/mascots/${p.id}.png`} alt={p.name} loading="lazy" draggable={false} className="forge-keep block h-[84px] w-full object-contain" />
                  <span className="block truncate px-1.5 pb-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-2)]">{p.name}</span>
                </button>
              ))}
            </div>
          </>)}
          {open && tab === "skin" && (<>
            <DragHint text="Drag a skin onto a character in a preview to restyle it. Tap to apply it to the selected character." />
            <div className="grid grid-cols-2 gap-2 px-4">
              {SKINS.map((k) => (
                <button type="button" key={k.id} data-testid="sp-skin-item" {...drag("application/x-forge-skin", { props: k.props, name: k.name })} onClick={() => onSkin(k.props, k.name)} className="rounded-[var(--radius-md)] bg-[var(--bg-raised)] p-3 text-start hover:border-[color:var(--line-3)]">
                  <span className="mb-2 flex gap-1.5">{[k.props.bodyColor, k.props.outfitColor, k.props.glowColor, k.props.hatColor].map((c, i) => <span key={i} className="h-[18px] flex-1 rounded-[var(--radius-sm)] border border-white/10" style={{ background: c }} />)}</span>
                  <span className="block text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{k.name}</span>
                  <span className="block text-[length:var(--text-sm)] capitalize text-[color:var(--fg-3)]">{k.props.outfit}{k.props.hat !== "none" ? ` · ${k.props.hat}` : ""}</span>
                </button>
              ))}
            </div>
          </>)}
          {open && tab === "anim" && (<>
            <DragHint text="Drag a motion onto a character to make it move that way. Tap to apply it to the selected character." />
            <div className="grid grid-cols-2 gap-2 px-4">
              {ANIMS.filter((a) => a.id !== "none").map((a) => (
                <button type="button" key={a.id} data-testid="sp-anim-item" {...drag("application/x-forge-anim", { anim: a.id, name: a.label })} onClick={() => onAnim(a.id, a.label)} className="rounded-[var(--radius-md)] bg-[var(--bg-raised)] px-3 py-2.5 text-start hover:border-[color:var(--line-3)]">
                  <span className="block text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{a.label}</span>
                  <span className="block text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{ANIM_HINT[a.id] ?? "Motion"}</span>
                </button>
              ))}
            </div>
          </>)}
          {open && tab === "mine" && (
            <div className="grid content-start gap-3 px-4">
              {projects.map((p) => (
                <button type="button" key={p.id} onClick={() => { setOpen(false); onProject(p.id); }} className={`group overflow-hidden rounded-[var(--radius-lg)] border text-start transition ${p.id === currentId ? "border-[color:var(--fg-3)]" : "border-[color:var(--line-1)] hover:border-[color:var(--line-3)]"} bg-[var(--bg-2)]`}>
                  <div className="pointer-events-none"><Lazy h={130}>{() => <Frame node={p.ast} width={330} height={130} scale={0.28} />}</Lazy></div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2"><span className="truncate text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{p.name}</span>{p.id === currentId && <span className="flex-none text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Showing</span>}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

/** The screen a project opens on: the name the caption shows under the project. */
/**
 * The frame's box on screen, kept current without asking the browser during a drag.
 *
 * `getBoundingClientRect()` on every dragover is a forced synchronous layout on every pointer move:
 * the browser has to settle the page before it can answer, and a drag fires these dozens of times a
 * second. The box only changes when the window, the panel or the scroll position does, so it is read
 * then and cached; a drag reads the cache.
 */
function useFrameRects() {
  const rects = useRef<Map<string, { left: number; width: number }>>(new Map());
  const measure = useCallback(() => {
    const next = new Map<string, { left: number; width: number }>();
    // Every open frame at once, on the events that can move one - not on the pointer moves that
    // merely read where it already is.
    for (const el of document.querySelectorAll<HTMLElement>("[data-preview-body]")) {
      const id = el.dataset.previewBody;
      if (!id) continue;
      const rect = el.getBoundingClientRect();
      next.set(id, { left: rect.left, width: rect.width });
    }
    rects.current = next;
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    // Capture, because the canvas scrolls inside its own container, not the window.
    window.addEventListener("scroll", measure, { capture: true, passive: true });
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, { capture: true } as EventListenerOptions);
    };
  }, [measure]);
  return { rects, measure };
}

function pageNameOf(ast: ForgeNode): string {
  const views = new Set<string>();
  const walk = (node: ForgeNode) => {
    if (node.props.view) String(node.props.view).split("|").forEach((v) => v && views.add(v));
    node.children.forEach(walk);
  };
  walk(ast);
  return String(ast.props.view0 ?? "") || [...views][0] || "Home";
}

const DEVICE_WIDTH: Record<Device, string> = {
  desktop: "1200px",
  tablet: "760px",
  mobile: "390px",
};

export function Canvas({
  projects,
  activeProjectId,
  onAddFirstSection,
  onSelectProject,
  onOpenCode,
  onCloseProject,
  onReplaceSlot,
  allProjects,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  device,
  onDeviceChange,
  zoom,
  onZoomChange,
  onAddFrame,
  hidden,
  handlersFor,
  onFrameDrop,
  compact,
  templates,
  onPickTemplate,
  onChoosePlatform,
  onInsertChar,
  onApplyCharacter,
  selectionActions,
  toolbarExtra,
  onScaleChange,
  onMarqueeSelect,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
}: {
  onScaleChange?: (scale: number) => void;
  onMarqueeSelect: (projectId: string, ids: string[]) => void;
  selectionActions?: React.ReactNode;
  /** A control of the editor's own that belongs in this row, next to the block strip. */
  toolbarExtra?: React.ReactNode;
  onInsertChar?: (node: ForgeNode, label: string) => void;
  onApplyCharacter?: (patch: { props: Record<string, string> }, label: string) => void;
  onChoosePlatform?: (oldId: string) => void;
  templates?: { id: string; name: string; categoryLabel: string }[];
  onPickTemplate?: (oldId: string, templateId: string) => void;
  compact?: boolean;
  projects: ForgeProject[];
  activeProjectId: string;
  /** Opens the Insert panel for a project that has nothing on the page yet. */
  onAddFirstSection: (projectId: string) => void;
  onSelectProject: (id: string) => void;
  onOpenCode: (id: string) => void;
  onCloseProject: (id: string) => void;
  onReplaceSlot: (oldId: string, newId: string) => void;
  allProjects: { id: string; name: string; ast: ForgeProject["ast"] }[];
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  device: Device;
  onDeviceChange: (device: Device) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onAddFrame?: () => void;
  /** The home screen is over the canvas: its floating dock would show through it. */
  hidden?: boolean;
  handlersFor: (projectId: string) => PreviewHandlers;
  onFrameDrop: (projectId: string, dataTransfer: DataTransfer) => void;
  onRenameProject: (id: string, name: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}) {
  const [live, setLive] = useState(false);
  // Frame boxes for the drag line, read when the window, a panel or the scroll moves - never per move.
  const { rects: frameRects, measure: measureFrames } = useFrameRects();
  /** Which preview's project menu is open, and the name being typed into it. */
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string | null>(null);
  /**
   * A drag is drawn here, not in the editor: the canvas and the block under the pointer subscribe to
   * the drag store, so a pointer move over the canvas never re-renders the shell around it.
   */
  const dragging = useSyncExternalStore(dragStore.subscribe, isDragging, isDragging);
  /** Which project the block in flight came from, so the other preview can offer itself. */
  const dragSourceId = useSyncExternalStore(dragStore.subscribe, () => dragStore.get().drag?.projectId ?? null, () => null);
  const dropTarget = useSyncExternalStore(dragStore.subscribe, readDropTarget, readDropTarget);
  /**
   * The insertion line is moved by writing its position straight to the element, not through state:
   * a pointer move must not cost a React render. One line at the exact cursor height replaces the
   * three-zone highlight, which used to jump between above, inside and below.
   */
  const insertLine = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      dragStore.subscribe(() => {
        const el = insertLine.current;
        if (!el) return;
        const { drag, pointer } = dragStore.get();
        if (!drag || !pointer) {
          el.style.opacity = "0";
          return;
        }
        el.style.opacity = "1";
        el.style.left = `${Math.round(pointer.left)}px`;
        el.style.top = `${Math.round(pointer.y)}px`;
        el.style.width = `${Math.round(pointer.width)}px`;
      }),
    [],
  );
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  /** Set once a marquee actually moved, so the click that ends it does not select a single block over the top. */
  const marqueeMoved = useRef(false);

  /**
   * Marquee selection. Dragging from empty canvas paints a rectangle and selects the blocks it
   * touches; only the outermost hits are kept, so dragging over a section selects the section
   * rather than the section and everything inside it.
   */
  function startMarquee(event: React.PointerEvent<HTMLDivElement>, projectId: string) {
    if (live || event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    // Dragging the block that is already selected is a block drag, and typing stays typing.
    // Anywhere else a drag paints a marquee.
    const host = target && target.closest("[data-forge-id]");
    if (host && host.getAttribute("data-forge-type") !== "Page" && host.getAttribute("data-selected") === "true") return;
    if (target && target.closest("input,textarea,select,[contenteditable=\"true\"]")) return;
    const pane = event.currentTarget;
    const origin = { x: event.clientX, y: event.clientY };
    let moved = false;
    marqueeMoved.current = false;
    setMarquee({ x: origin.x, y: origin.y, w: 0, h: 0 });
    const move = (ev: PointerEvent) => {
      const x = Math.min(origin.x, ev.clientX);
      const y = Math.min(origin.y, ev.clientY);
      const w = Math.abs(ev.clientX - origin.x);
      const h = Math.abs(ev.clientY - origin.y);
      if (!moved && w < 4 && h < 4) return;
      moved = true;
      marqueeMoved.current = true;
      setMarquee({ x, y, w, h });
      const box = { left: x, top: y, right: x + w, bottom: y + h };
      const hits: HTMLElement[] = [];
      pane.querySelectorAll<HTMLElement>("[data-forge-id]").forEach((el) => {
        if (el.getAttribute("data-forge-type") === "Page") return;
        if (!pane.contains(el)) return;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return;
        if (r.right < box.left || r.left > box.right || r.bottom < box.top || r.top > box.bottom) return;
        hits.push(el);
      });
      const inside = new Set(hits);
      const outer = hits.filter((el) => {
        let parent = el.parentElement;
        while (parent) {
          if (inside.has(parent)) return false;
          parent = parent.parentElement;
        }
        return true;
      });
      onMarqueeSelect(projectId, outer.map((el) => el.getAttribute("data-forge-id") ?? "").filter(Boolean));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setMarquee(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }
  const targetProject = dropTarget ? projects.find((p) => p.id === dropTarget.projectId) : null;
  const targetNode = targetProject && dropTarget ? findNode(targetProject.ast, dropTarget.nodeId) : null;
  /**
   * What the drop under the pointer will do, in one line: move inside a project, swap onto a block
   * in the other preview, move across onto empty space, and copy for any of them while Alt is held.
   * The gesture carries the intent, so nothing has to be switched on first.
   */
  // Alt is read from the keyboard too, so the line changes the moment it is pressed, not on the
  // next pointer move. Every dragOver also refreshes it, which covers a drag that starts with Alt down.
  useEffect(() => {
    const down = (event: KeyboardEvent) => dragStore.setAlt(event.altKey);
    const blur = () => dragStore.setAlt(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", down);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", down);
      window.removeEventListener("blur", blur);
    };
  }, []);
  const draggedNodeId = useSyncExternalStore(dragStore.subscribe, dragNodeId, dragNodeId);
  const draggedProjectId = useSyncExternalStore(dragStore.subscribe, dragProjectId, dragProjectId);
  const altHeld = useSyncExternalStore(dragStore.subscribe, dragAlt, dragAlt);
  const draggedIds = useSyncExternalStore(dragStore.subscribe, () => dragStore.get().drag?.ids ?? null, () => null);
  const draggedProject = draggedProjectId ? projects.find((p) => p.id === draggedProjectId) : null;
  // Over a preview's empty space there is no block to read, so the preview under the pointer is
  // tracked here and the line can still name the project the block will land in.
  const [frameHover, setFrameHover] = useState<string | null>(null);
  useEffect(() => { if (!dragging && frameHover) setFrameHover(null); }, [dragging, frameHover]);
  const hoverProjectId = dropTarget?.projectId ?? frameHover;
  const hoverProject = hoverProjectId ? projects.find((p) => p.id === hoverProjectId) : null;
  const draggedNode = draggedProject && draggedNodeId ? findNode(draggedProject.ast, draggedNodeId) : null;
  const otherProject = Boolean(draggedProjectId && hoverProjectId && draggedProjectId !== hoverProjectId);
  const swapping =
    otherProject && !altHeld && Boolean(draggedNode && targetNode && draggedNode.type !== "Page" && targetNode.type !== "Page" && draggedNode.id !== targetNode.id) && !(draggedIds && draggedIds.length > 1);
  const blockCount = draggedIds && draggedIds.length > 1 ? draggedIds.length : 0;
  const intentLine = !draggedNode
    ? "Drop on a project preview"
    : swapping
      ? `Drop to swap ${draggedNode.name} with ${targetNode?.name ?? "that block"} - Alt to copy`
      : otherProject
        ? `Drop to ${altHeld ? "copy" : "move"}${blockCount ? ` ${blockCount} blocks` : ""} to ${hoverProject?.name ?? "the other preview"} - ${altHeld ? "release Alt to move" : "Alt to copy"}`
        : targetNode && targetNode.type !== "Page"
          ? `Drop ${dropTarget?.place === "before" ? "above" : dropTarget?.place === "after" ? "below" : "into"} ${targetNode.name} - Alt to copy`
          : `Drop to ${altHeld ? "copy" : "move"} here - ${altHeld ? "release Alt to move" : "Alt to copy"}`;

  return (
    <main className="relative flex min-w-0 flex-1 flex-col bg-[#151516]">
      <style dangerouslySetInnerHTML={{ __html: previewResponsiveCss() }} />
      <div ref={insertLine} aria-hidden data-testid="insert-line" className="pointer-events-none fixed z-[70] h-[2px] rounded-full bg-[var(--accent)] opacity-0 shadow-[0_0_0_1px_rgba(0,0,0,0.55)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.022) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.022) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      <div className={`relative h-[42px] flex-none items-center gap-3 overflow-x-auto whitespace-nowrap border-b border-[var(--c-neutral-9)] bg-[#0d0d0d] px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${compact ? "hidden" : "flex"}`}>
        {!compact && <span data-testid="open-project-count" className="mr-auto text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{projects.length} / {MAX_OPEN_PROJECTS} projects open · drag parts between previews</span>}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            data-testid="tb-undo"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] text-[var(--c-neutral-35)] hover:bg-[var(--c-neutral-11)] hover:text-white disabled:opacity-30"
          ><Undo2 size={15} strokeWidth={1.5} /></button>
          <button
            type="button"
            data-testid="tb-redo"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] text-[var(--c-neutral-35)] hover:bg-[var(--c-neutral-11)] hover:text-white disabled:opacity-30"
          ><Redo2 size={15} strokeWidth={1.5} /></button>
          <span aria-hidden className="mx-1 h-[16px] w-px flex-none bg-[var(--c-neutral-15)]" />
          <button
            type="button"
            data-testid="try-toggle"
            title="Try: clicks inside the preview work like the real site (nothing is selected). Switch off to select and edit parts."
            onClick={() => setLive((v) => !v)}
            className={`flex h-[26px] items-center gap-1.5 rounded-[7px] px-2 text-[11.5px] ${live ? "bg-[var(--c-neutral-15)] text-white" : "text-[var(--c-neutral-35)] hover:bg-[var(--c-neutral-11)] hover:text-white"}`}
          ><MousePointer2 size={14} strokeWidth={1.5} />{live ? "Trying" : "Try it"}</button>
          {!compact && selectionActions}
          {!compact && toolbarExtra}
          {dragging && (
            <span data-testid="drop-hint" className="rounded-[6px] border border-[var(--c-neutral-18)] bg-[var(--c-neutral-4)] px-2 py-1 text-[11.5px] text-[var(--c-neutral-42)]">
              {intentLine}
            </span>
          )}
        </div>
      </div>

      {/* A responsive grid keeps several project previews visible at once; when the grid grows beyond
          the available height it scrolls instead of shrinking every preview into an unreadable strip. */}
      <div
        className={`relative min-h-0 flex-1 gap-4 px-4 pt-3 ${compact ? "pb-32" : "pb-3"} ${projects.length > 2 ? "overflow-y-auto" : "overflow-hidden overflow-x-clip"} ${projects.length >= 2 ? "grid" : "flex flex-col"}`}
        style={projects.length >= 2 ? { gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))", gridAutoRows: projects.length >= 3 ? "minmax(320px, calc((100% - 16px) / 2))" : "minmax(0, 1fr)" } : undefined}
        onClick={() => onSelectProject(activeProjectId)}
      >
        {/* The floating dock: what the pointer does, and how much of the page is on screen. */}
        {!compact && !hidden && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-[60] flex justify-center">
            <div className="pointer-events-auto flex h-[38px] items-center gap-0.5 rounded-[10px] border border-[var(--c-neutral-18)] bg-[#141414]/95 px-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.55)] backdrop-blur">
              {([
                [MousePointer2, "Select", true],
                [Hand, "Pan", false],
                [MessageSquare, "Comment", false],
                [Sun, "Appearance", false],
              ] as const).map(([Glyph, label, on]) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  title={label}
                  className={`flex h-[28px] w-[28px] items-center justify-center rounded-[7px] ${on ? "bg-[#262626] text-white" : "text-[var(--c-neutral-35)] hover:bg-[var(--c-neutral-11)] hover:text-white"}`}
                ><Glyph size={16} strokeWidth={1.5} /></button>
              ))}
              <span aria-hidden className="mx-1 h-[18px] w-px bg-[var(--c-neutral-18)]" />
              <div data-testid="canvas-zoom" className="flex items-center gap-1 text-[11.5px] text-[var(--c-neutral-42)]">
                <button type="button" onClick={() => onZoomChange(Math.max(0.25, Math.round((zoom - 0.1) * 10) / 10))} aria-label="Zoom out" className="flex h-[24px] w-[20px] items-center justify-center rounded-[5px] text-[var(--c-neutral-35)] hover:bg-[var(--c-neutral-11)] hover:text-white">−</button>
                <span className="w-[42px] text-center font-mono" title="Zoom: how large the preview is drawn">{Math.round(zoom * 100)}%</span>
                <button type="button" onClick={() => onZoomChange(Math.min(1.5, Math.round((zoom + 0.1) * 10) / 10))} aria-label="Zoom in" className="flex h-[24px] w-[20px] items-center justify-center rounded-[5px] text-[var(--c-neutral-35)] hover:bg-[var(--c-neutral-11)] hover:text-white">+</button>
              </div>
            </div>
          </div>
        )}

        {projects.map((project, index) => {
          const active = project.id === activeProjectId;
          return (
            <div
              key={project.id}
              data-testid="canvas-project"
              data-project-id={project.id}
              className="relative flex min-h-0 flex-1 flex-col"
              style={projects.length >= 2 ? { height: "100%", minHeight: projects.length >= 3 ? 320 : 0, flex: "none" } : undefined}
            >
              <div className="flex h-[32px] flex-none items-center gap-2 px-0.5" data-caption={project.id}>
                {/* The marker and the weight of the name say which preview is being edited. */}
                <span aria-hidden className={`h-[6px] w-[6px] flex-none rounded-full ${active ? "bg-[var(--accent)]" : "bg-[var(--fg-3)]/50"}`} />
                <button
                  type="button"
                  onClick={(event) => { event.stopPropagation(); onSelectProject(project.id); }}
                  title={active ? `${project.name}: the preview you are editing` : `${project.name}: click to edit this one`}
                  className={`min-w-0 max-w-[320px] flex-1 truncate text-[length:var(--text-md)] ${active ? "font-semibold text-[color:var(--fg-1)]" : "font-medium text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"}`}
                >
                  <span>{project.name}</span><span className="mx-1 text-[color:var(--fg-4)]">·</span><span className="font-normal text-[color:var(--fg-3)]">{pageNameOf(project.ast)}</span>
                </button>
                <span className={`ml-1 rounded-full border px-1.5 py-[1px] text-[length:var(--text-xs)] ${active ? "border-[color:var(--accent)]/50 text-[color:var(--accent)]" : "border-[color:var(--line-2)] text-[color:var(--fg-3)]"}`}>
                  {active ? "Editing" : "Drop target"}
                </span>
                <div className="ml-auto flex items-center gap-1">
                  {!compact && (
                    <button
                      type="button"
                      data-testid={`project-code-${project.id}`}
                      aria-label={`Open ${project.name} code`}
                      title={`View and edit code for ${project.name}; supported changes sync to the visual canvas`}
                      onClick={(event) => { event.stopPropagation(); onOpenCode(project.id); }}
                      className="flex h-[24px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--c-indigo-4)] bg-[var(--c-indigo-1)] px-2 text-[length:var(--text-xs)] font-semibold text-[var(--c-indigo-10)] hover:border-[var(--c-indigo-5)] hover:bg-[var(--c-indigo-2)] hover:text-white"
                    ><Code2 size={12} />Code</button>
                  )}
                  <button
                    type="button"
                    data-testid={`close-preview-${project.id}`}
                    aria-label={`Close ${project.name} preview`}
                    title="Close this canvas preview; the project remains in Projects"
                    disabled={projects.length <= 1}
                    onClick={(event) => { event.stopPropagation(); onCloseProject(project.id); }}
                    className="flex h-[22px] w-[24px] items-center justify-center rounded-[var(--radius-sm)] border border-transparent text-[color:var(--fg-3)] hover:border-[color:var(--line-2)] hover:text-[color:var(--fg-1)] disabled:opacity-30"
                  >×</button>
                  <button type="button" data-testid="try-toggle" title="Try: clicks inside the preview work like the real site (nothing is selected). Switch off to select and edit parts. Different from Preview, which opens the template full screen."
                    onClick={(e) => { e.stopPropagation(); onSelectProject(project.id); setLive((v) => !v); }}
                    className={`h-[22px] whitespace-nowrap rounded-[var(--radius-sm)] border px-2 text-[length:var(--text-xs)] ${live ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-0)]" : "border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-1)] hover:border-[color:var(--fg-1)]"}`}>{live ? "Try: on" : "Try"}</button>
                  <div className="relative">
                    <button
                      type="button"
                      data-testid={`project-menu-${project.id}`}
                      aria-label={`${project.name} menu`}
                      title={`${project.name}: rename, duplicate, delete`}
                      aria-expanded={menuFor === project.id}
                      onClick={(e) => { e.stopPropagation(); setMenuFor((cur) => (cur === project.id ? null : project.id)); setRenameDraft(null); }}
                      className="flex h-[22px] w-[24px] items-center justify-center rounded-[var(--radius-sm)] border border-transparent text-[color:var(--fg-3)] hover:border-[color:var(--line-2)] hover:text-[color:var(--fg-1)]"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" /></svg>
                    </button>
                    {menuFor === project.id && (
                      <>
                      {/* A menu closes when you click anywhere else, like every other menu. */}
                      <div className="fixed inset-0 z-[75]" onClick={(e) => { e.stopPropagation(); setMenuFor(null); setRenameDraft(null); }} />
                      <div className="absolute right-0 top-[26px] z-[80] w-[184px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-2)] p-1 shadow-[0_16px_40px_rgba(0,0,0,0.6)]" onClick={(e) => e.stopPropagation()}>
                        {renameDraft === null ? (
                          <button type="button" onClick={() => { setRenameDraft(project.name); onSelectProject(project.id); }} className="flex h-[28px] w-full items-center rounded-[var(--radius-sm)] px-2 text-start text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:bg-[var(--bg-3)] hover:text-[color:var(--fg-1)]">Rename project</button>
                        ) : (
                          <input
                            autoFocus
                            value={renameDraft}
                            aria-label="Project name"
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") { const name = renameDraft.trim(); if (name) onRenameProject(project.id, name); setRenameDraft(null); setMenuFor(null); }
                              if (e.key === "Escape") { setRenameDraft(null); }
                            }}
                            onBlur={() => { const name = renameDraft.trim(); if (name && name !== project.name) onRenameProject(project.id, name); setRenameDraft(null); }}
                            className="mb-1 h-[26px] w-full rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none"
                          />
                        )}
                        <button type="button" onClick={() => { onDuplicateProject(project.id); setMenuFor(null); }} className="flex h-[28px] w-full items-center rounded-[var(--radius-sm)] px-2 text-start text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:bg-[var(--bg-3)] hover:text-[color:var(--fg-1)]">Duplicate</button>
                        <button type="button" disabled={projects.length < 2} onClick={() => { onDeleteProject(project.id); setMenuFor(null); }} className="flex h-[28px] w-full items-center rounded-[var(--radius-sm)] px-2 text-start text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:bg-[var(--bg-3)] hover:text-[color:var(--fg-1)] disabled:opacity-40">Move to Trash</button>
                      </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {dragging && dragSourceId !== project.id && (
                <span data-testid="drop-here" className="pointer-events-none absolute right-2 top-1 z-[60] rounded-full border border-[var(--accent)] bg-[var(--bg-2)] px-2 py-[2px] text-[length:var(--text-xs)] text-[color:var(--accent)]">
                  Drop here
                </span>
              )}
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  dragStore.setAlt(event.altKey);
                  if (frameHover !== project.id) setFrameHover(project.id);
                  // Over the frame itself there is no block to insert beside: the line still follows the
                  // cursor. The box comes from the cache, so a pointer move costs no layout.
                  if (!frameRects.current.has(project.id)) measureFrames();
                  const rect = frameRects.current.get(project.id) ?? { left: 0, width: 0 };
                  dragStore.over(null, { x: event.clientX, y: event.clientY, left: rect.left, width: rect.width });
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  onFrameDrop(project.id, event.dataTransfer);
                }}
                data-preview-body={project.id}
                data-forge-device={device}
                onPointerDown={(event) => startMarquee(event, project.id)}
                onClickCapture={(event) => {
                  if (!marqueeMoved.current) return;
                  marqueeMoved.current = false;
                  event.stopPropagation();
                  event.preventDefault();
                }}
                className={`min-h-0 flex-1 overflow-auto rounded-[0_9px_9px_9px] border bg-[var(--bg-2)] ${
                  dragging && dragSourceId !== project.id
                    ? "border-[var(--accent)] shadow-[0_0_0_1px_var(--accent),0_18px_50px_rgba(0,0,0,0.55)]"
                    : active
                      ? "border-[var(--border)] shadow-[0_18px_50px_rgba(0,0,0,0.55)]"
                      : "border-dashed border-[color:var(--line-2)] shadow-[0_18px_50px_rgba(0,0,0,0.55)]"
                }`}
              >
                {marquee && (
                  <div aria-hidden className="pointer-events-none fixed z-[70] rounded-[2px] border border-[var(--accent)] bg-[var(--accent)]/15" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} />
                )}
                <FitBox enabled={device === "desktop"} onScale={onScaleChange}>
                {project.ast.children.length === 0 ? (
                  // A new project is empty, so the frame says what to do next instead of showing a
                  // blank sheet with no way in.
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 p-8 text-center" data-testid="empty-canvas">
                    <p className="text-[length:var(--text-sm)] font-medium text-[color:var(--fg-1)]">This page is empty</p>
                    <p className="max-w-[320px] text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Add a section from the Insert panel, or ask the agent to build one.</p>
                    <button type="button" onClick={() => onAddFirstSection(project.id)} className="pointer-events-auto flex h-[30px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] px-3 text-[length:var(--text-sm)] font-semibold text-[color:var(--bg-0)] hover:bg-white">
                      Add your first section
                    </button>
                  </div>
                ) : (
                <PreviewFrame
                  node={project.ast}
                  handlers={handlersFor(project.id)}
                  zoom={zoom}
                  maxWidth={DEVICE_WIDTH[device]}
                  interactive={live}
                  showViews
                  trackDrag={!live}
                  trackSelection={true}
                />
                )}
                </FitBox>
              </div>
            </div>
          );
        })}
      </div>
      <ProjectPicker
        currentId={activeProjectId}
        currentName={projects.find((p) => p.id === activeProjectId)?.name ?? ""}
        projects={allProjects.map((p) => ({ id: p.id, name: p.name, ast: p.ast }))}
        onProject={(id) => onReplaceSlot(projects.find((p) => p.id === activeProjectId)?.id ?? projects[0]?.id ?? id, id)}
        onPlatform={(tplId) => { onPickTemplate?.(activeProjectId, tplId); return TEMPLATE_CATALOG.find((t) => t.id === tplId)?.name ?? ""; }}
        onInsertChar={(n, l) => onInsertChar?.(n, l)}
        onSkin={(p, l) => onApplyCharacter?.({ props: p }, l)}
        onAnim={(a, l) => onApplyCharacter?.({ props: { anim: a } }, l)}
      />
    </main>
  );
}
