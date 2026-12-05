"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ExportDialog } from "./ExportDialog";
import type { Device, DragMode, ForgeProject, Selection } from "@/lib/ast/types";
import { countNodes, findNode } from "@/lib/ast/ops";
import { PreviewFrame, type PreviewHandlers } from "./Preview";
import { dragStore, dropTarget as readDropTarget, isDragging } from "@/lib/editor/dragStore";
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

/** Templates are laid out for a full-width page. In a narrower frame they are scaled down to fit instead of clipping. */
const DESIGN_WIDTH = 1200;
function FitBox({ children, enabled, onScale }: { children: React.ReactNode; enabled: boolean; onScale?: (scale: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number; cw: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const i = inner.current;
      const cw = i ? Math.max(i.scrollWidth, el.clientWidth < 520 ? 820 : DESIGN_WIDTH) : DESIGN_WIDTH;
      setBox({ w: el.clientWidth, h: el.clientHeight, cw });
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    if (inner.current) ro.observe(inner.current);
    const mo = new MutationObserver(read);
    mo.observe(el, { childList: true, subtree: true });
    return () => { ro.disconnect(); mo.disconnect(); };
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
        className={`fixed right-0 top-0 z-[90] flex h-full w-[min(360px,92vw)] flex-col border-l border-[var(--border)] bg-[var(--bg-2)] shadow-[-20px_0_50px_rgba(0,0,0,0.45)] transition-transform duration-200 ${open ? "translate-x-0" : "translate-x-full"}`}>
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
                  <span className="block truncate px-1.5 pb-1.5 text-[8.5px] text-[color:var(--fg-3)]">{c.group === "SDEX Plush" ? "SDEX original" : c.credit.replace("Style inspired by ", "").replace(/\. Design belongs to /, " / ")}</span>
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
                <button type="button" key={k.id} data-testid="sp-skin-item" {...drag("application/x-forge-skin", { props: k.props, name: k.name })} onClick={() => onSkin(k.props, k.name)} className="rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-3 text-start hover:border-[color:var(--line-3)]">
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
                <button type="button" key={a.id} data-testid="sp-anim-item" {...drag("application/x-forge-anim", { anim: a.id, name: a.label })} onClick={() => onAnim(a.id, a.label)} className="rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-3 py-2.5 text-start hover:border-[color:var(--line-3)]">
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

const DEVICE_WIDTH: Record<Device, string> = {
  desktop: "1200px",
  tablet: "760px",
  mobile: "390px",
};

export function Canvas({
  projects,
  activeProjectId,
  onSelectProject,
  onReplaceSlot,
  allProjects,
  selection,
  mode,
  onModeChange,
  device,
  onDeviceChange,
  zoom,
  onZoomChange,
  handlersFor,
  onFrameDrop,
  compact,
  templates,
  onPickTemplate,
  onChoosePlatform,
  onInsertChar,
  onApplyCharacter,
  selectionActions,
  onScaleChange,
  onMarqueeSelect,
}: {
  onScaleChange?: (scale: number) => void;
  onMarqueeSelect: (projectId: string, ids: string[]) => void;
  selectionActions?: React.ReactNode;
  onInsertChar?: (node: ForgeNode, label: string) => void;
  onApplyCharacter?: (patch: { props: Record<string, string> }, label: string) => void;
  onChoosePlatform?: (oldId: string) => void;
  templates?: { id: string; name: string; categoryLabel: string }[];
  onPickTemplate?: (oldId: string, templateId: string) => void;
  compact?: boolean;
  projects: ForgeProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onReplaceSlot: (oldId: string, newId: string) => void;
  allProjects: { id: string; name: string; ast: ForgeProject["ast"] }[];
  selection: Selection;
  mode: DragMode;
  onModeChange: (mode: DragMode) => void;
  device: Device;
  onDeviceChange: (device: Device) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  handlersFor: (projectId: string) => PreviewHandlers;
  onFrameDrop: (projectId: string, dataTransfer: DataTransfer) => void;
}) {
  const [live, setLive] = useState(false);
  /**
   * A drag is drawn here, not in the editor: the canvas and the block under the pointer subscribe to
   * the drag store, so a pointer move over the canvas never re-renders the shell around it.
   */
  const dragging = useSyncExternalStore(dragStore.subscribe, isDragging, isDragging);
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
  const [codeFor, setCodeFor] = useState<string | null>(null);
  const altRef = useRef(0);
  const targetProject = dropTarget ? projects.find((p) => p.id === dropTarget.projectId) : null;
  const targetNode = targetProject && dropTarget ? findNode(targetProject.ast, dropTarget.nodeId) : null;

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
      <div className={`relative h-[42px] flex-none items-center gap-3 overflow-x-auto whitespace-nowrap border-b border-[color:var(--line-1)] bg-[var(--bg-1)] px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${compact ? "hidden" : "flex"}`}>
        <button
          onClick={() => setLive((v) => !v)}
          className={`h-[26px] rounded-[var(--radius-sm)] border px-2.5 text-[length:var(--text-sm)] ${live ? "border-[color:var(--line-2)] bg-[var(--fg-1)] text-[color:var(--bg-2)]" : "border-[color:var(--line-1)] bg-[var(--bg-2)] text-[color:var(--fg-2)]"}`}
        >
          {live ? "Try it: on" : "Try it"}
        </button>


        <div className={compact ? "hidden" : "flex items-center gap-1 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-0.5"}>
          <span className="px-1.5 text-[length:var(--text-xs)] tracking-[0.08em] text-[color:var(--fg-3)] uppercase">Drag mode</span>
          {(
            [
              ["swap", "Swap"],
              ["copy", "Copy"],
              ["move", "Move"],
            ] as [DragMode, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => onModeChange(id)}
              className={`h-[22px] rounded-[var(--radius-sm)] px-2 text-[length:var(--text-sm)] ${
                mode === id ? "bg-[var(--bg-4)] text-[color:var(--fg-1)]" : "text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {!compact && selectionActions}
          {dragging ? (
            <span className="rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-2 py-1 text-[length:var(--text-sm)] text-[color:var(--fg-2)]">
              {targetNode ? (dropTarget?.place === "before" ? `Drop above ${targetNode.name}` : dropTarget?.place === "after" ? `Drop below ${targetNode.name}` : `Drop into ${targetNode.name}`) : "Drop on a project preview"}
            </span>
          ) : (
            <span className="hidden whitespace-nowrap text-[length:var(--text-sm)] text-[color:var(--fg-3)] min-[1500px]:inline">Drag between previews</span>
          )}
          <span className="hidden rounded-[var(--radius-sm)] border border-[color:var(--line-1)] px-2 py-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)] min-[1400px]:inline">
            {projects.length} in view
          </span>
        </div>
      </div>

      <div className={`relative flex-1 overflow-y-auto px-4 pt-3 ${compact ? "pb-32" : "pb-16"}`} onClick={() => onSelectProject(activeProjectId)}>
        {projects.map((project, index) => {
          const active = project.id === activeProjectId;
          return (
            <div key={project.id} className="mb-2">
              <div className="flex items-end gap-1">
                <button
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelectProject(project.id);
                  }}
                  className={`flex h-[30px] items-center gap-2 rounded-t-[7px] border border-b-0 px-2.5 text-[length:var(--text-sm)] ${
                    active
                      ? "border-[color:var(--line-1)] bg-[var(--bg-3)] text-[color:var(--fg-2)]"
                      : "border-transparent bg-transparent text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"
                  }`}
                >
                  <span className={`h-[5px] w-[5px] rounded-full ${active ? "bg-[var(--fg-2)]" : "bg-[var(--fg-3)]"}`} />
                  {project.name}
                </button>
                <button type="button" data-testid="project-picker" aria-label="Open the side picker" title="Characters, skins, animations and platform projects"
                  onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent("forge-open-picker")); }}
                  className="mb-1 flex h-[22px] items-center gap-1 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-2)] hover:text-white">▾{compact ? "" : <span>Library</span>}</button>
                <button
                  onClick={(event) => { event.stopPropagation(); onChoosePlatform?.(project.id); }}
                  data-testid="choose-platform"
                  title="Choose from platform templates"
                  className="mb-1 ml-1 h-[22px] whitespace-nowrap rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-2 text-[length:var(--text-xs)] text-[color:var(--fg-1)] hover:border-[color:var(--fg-1)]"
                >
                  {compact ? "Templates" : "Choose a template"}
                </button>
                <button type="button" data-testid="code-open" title="Show the full project code, updated live"
                  onClick={(e) => { e.stopPropagation(); setCodeFor((c) => (c === project.id ? null : project.id)); }}
                  className={`mb-1 ml-1 h-[22px] rounded-[var(--radius-sm)] border px-2 font-mono text-[length:var(--text-xs)] ${codeFor === project.id ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-0)]" : "border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-1)] hover:border-[color:var(--fg-1)]"}`}>{"</>"}{compact ? "" : " Code"}</button>
                <span className="mb-1.5 ml-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{countNodes(project.ast)} nodes</span>
                <button type="button" data-testid="try-toggle" title="Try: clicks inside the preview work like the real site (nothing is selected). Switch off to select and edit parts. Different from Preview, which opens the template full screen."
                  onClick={(e) => { e.stopPropagation(); onSelectProject(project.id); setLive((v) => !v); }}
                  className={`mb-1 ml-1 h-[22px] whitespace-nowrap rounded-[var(--radius-sm)] border px-2 text-[length:var(--text-xs)] ${live ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-0)]" : "border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-1)] hover:border-[color:var(--fg-1)]"}`}>{live ? "Try: on" : "Try"}</button>
                {codeFor === project.id && typeof document !== "undefined" && createPortal(<ExportDialog docked project={project} onClose={() => setCodeFor(null)} />, document.body)}
              </div>

              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  // Over the frame itself there is no block to insert beside: the line still follows the cursor.
                  const rect = event.currentTarget.getBoundingClientRect();
                  dragStore.over(null, { x: event.clientX, y: event.clientY, left: rect.left, width: rect.width });
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  onFrameDrop(project.id, event.dataTransfer);
                }}
                data-preview-body=""
                data-forge-device={device}
                onPointerDown={(event) => startMarquee(event, project.id)}
                onClickCapture={(event) => {
                  if (!marqueeMoved.current) return;
                  marqueeMoved.current = false;
                  event.stopPropagation();
                  event.preventDefault();
                }}
                className={`${compact ? "overflow-auto" : "overflow-hidden"} rounded-[0_9px_9px_9px] border bg-[var(--bg-2)] shadow-[0_18px_50px_rgba(0,0,0,0.55)] ${
                  active ? "border-[var(--border)]" : "border-[color:var(--line-1)]"
                }`}
                style={{ height: projects.length === 1 ? "calc(100vh - 190px)" : "max(340px, calc((100vh - 285px) / 2))" }}
              >
                {marquee && (
                  <div aria-hidden className="pointer-events-none fixed z-[70] rounded-[2px] border border-[var(--accent)] bg-[var(--accent)]/15" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} />
                )}
                <FitBox enabled={device === "desktop"} onScale={onScaleChange}>
                <PreviewFrame
                  node={project.ast}
                  handlers={handlersFor(project.id)}
                  zoom={zoom}
                  maxWidth={DEVICE_WIDTH[device]}
                  interactive={live}
                  showViews
                  trackDrag={!live}
                />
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
        onPlatform={(tplId) => { const slotIdx = altRef.current % 2; altRef.current += 1; const slot = projects[slotIdx]; onPickTemplate?.(slot ? slot.id : "__new", tplId); return TEMPLATE_CATALOG.find((t) => t.id === tplId)?.name ?? ""; }}
        onInsertChar={(n, l) => onInsertChar?.(n, l)}
        onSkin={(p, l) => onApplyCharacter?.({ props: p }, l)}
        onAnim={(a, l) => onApplyCharacter?.({ props: { anim: a } }, l)}
      />
    </main>
  );
}
