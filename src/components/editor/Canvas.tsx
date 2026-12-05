"use client";

import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { createPortal } from "react-dom";
import { ExportDialog } from "./ExportDialog";
import type { Device, DragMode, ForgeProject, Selection } from "@/lib/ast/types";
import { countNodes, findNode } from "@/lib/ast/ops";
import { PreviewFrame, type PreviewHandlers } from "./Preview";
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
        className={`fixed right-0 top-0 z-[90] flex h-full w-[min(360px,92vw)] flex-col border-l border-[#2b2b32] bg-[var(--bg-2)] shadow-[-20px_0_50px_rgba(0,0,0,0.45)] transition-transform duration-200 ${open ? "translate-x-0" : "translate-x-full"}`}>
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
  dropTarget,
  onFrameDrop,
  dragging,
  compact,
  templates,
  onPickTemplate,
  onChoosePlatform,
  onInsertChar,
  onApplyCharacter,
  selectionActions,
  onScaleChange,
}: {
  onScaleChange?: (scale: number) => void;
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
  dropTarget: { projectId: string; nodeId: string; place?: "before" | "inside" | "after" } | null;
  onFrameDrop: (projectId: string, dataTransfer: DataTransfer) => void;
  dragging: boolean;
}) {
  const [live, setLive] = useState(false);
  const [blockLabel, setBlockLabel] = useState<string | null>(null);
  // One engine for every block move: pointer drag with a small activation distance so a click stays
  // a selection, and the keyboard sensor so a block can be moved without a mouse.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  type BlockData = { projectId?: string; nodeId?: string; canContain?: boolean };

  /** Where the pointer sits in the block under it: the top and bottom bands mean before/after, the middle means inside. */
  function placeForPointer(canContainKids: boolean, pointerY: number, rect: { top: number; height: number }) {
    const y = pointerY - rect.top;
    if (!canContainKids) return y < rect.height / 2 ? "before" : "after";
    const edge = Math.min(Math.max(rect.height * 0.28, 14), 70);
    if (y < edge) return "before";
    if (y > rect.height - edge) return "after";
    return "inside";
  }

  function pointerY(event: { activatorEvent: Event; delta: { y: number } }) {
    const start = event.activatorEvent as PointerEvent;
    return (typeof start.clientY === "number" ? start.clientY : 0) + event.delta.y;
  }

  function blockDragStart(event: DragStartEvent) {
    const data = event.active.data.current as BlockData | undefined;
    if (process.env.NODE_ENV !== "production") console.log("[dnd] start", JSON.stringify(data));
    if (!data?.projectId || !data.nodeId) return;
    handlersFor(data.projectId).onNodeDragStart(data.nodeId);
    const project = projects.find((p) => p.id === data.projectId);
    const node = project ? findNode(project.ast, data.nodeId) : null;
    setBlockLabel(node?.name ?? "Block");
  }

  function blockDragOver(event: DragOverEvent) {
    const over = event.over?.data.current as BlockData | undefined;
    if (!over?.projectId || !over.nodeId || !event.over) return;
    handlersFor(over.projectId).onNodeDragOver(over.nodeId, false, placeForPointer(Boolean(over.canContain), pointerY(event), event.over.rect));
  }

  function blockDragEnd(event: DragEndEvent) {
    const active = event.active.data.current as BlockData | undefined;
    const over = event.over?.data.current as BlockData | undefined;
    setBlockLabel(null);
    if (!active?.projectId) return;
    if (!over?.projectId || !over.nodeId || !event.over) {
      handlersFor(active.projectId).onDragEnd();
      return;
    }
    const place = placeForPointer(Boolean(over.canContain), pointerY(event), event.over.rect);
    // The drop path is the same one the native drag used: an empty transfer means "move the block
    // that is already being dragged", which is the drag state set on drag start.
    if (process.env.NODE_ENV !== "production") console.log("[dnd] drop", JSON.stringify({ active: active.nodeId, over: over.nodeId, place }));
    const empty = { getData: () => "" } as unknown as DataTransfer;
    handlersFor(over.projectId).onNodeDrop(over.nodeId, event.activatorEvent instanceof KeyboardEvent ? true : false, empty, place);
  }

  function blockDragCancel() {
    setBlockLabel(null);
    projects.forEach((p) => handlersFor(p.id).onDragEnd());
  }
  const [codeFor, setCodeFor] = useState<string | null>(null);
  const altRef = useRef(0);
  const targetProject = dropTarget ? projects.find((p) => p.id === dropTarget.projectId) : null;
  const targetNode = targetProject && dropTarget ? findNode(targetProject.ast, dropTarget.nodeId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={blockDragStart}
      onDragOver={blockDragOver}
      onDragEnd={blockDragEnd}
      onDragCancel={blockDragCancel}
    >
    <main className="relative flex min-w-0 flex-1 flex-col bg-[#151516]">
      <style dangerouslySetInnerHTML={{ __html: previewResponsiveCss() }} />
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
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  onFrameDrop(project.id, event.dataTransfer);
                }}
                data-preview-body=""
                data-forge-device={device}
                className={`${compact ? "overflow-auto" : "overflow-hidden"} rounded-[0_9px_9px_9px] border bg-[var(--bg-2)] shadow-[0_18px_50px_rgba(0,0,0,0.55)] ${
                  active ? "border-[#2a2a33]" : "border-[color:var(--line-1)]"
                }`}
                style={{ height: projects.length === 1 ? "calc(100vh - 190px)" : "max(340px, calc((100vh - 285px) / 2))" }}
              >
                <FitBox enabled={device === "desktop"} onScale={onScaleChange}>
                <PreviewFrame
                  node={project.ast}
                  handlers={handlersFor(project.id)}
                  zoom={zoom}
                  maxWidth={DEVICE_WIDTH[device]}
                  interactive={live}
                  showViews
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
      <DragOverlay dropAnimation={null}>
        {blockLabel ? (
          <div className="rounded-[var(--radius-sm)] border border-[color:var(--accent-line)] bg-[var(--bg-3)] px-2.5 py-1 text-[length:var(--text-sm)] text-[color:var(--fg-1)] shadow-[0_10px_30px_rgba(0,0,0,0.55)]">
            {blockLabel}
          </div>
        ) : null}
      </DragOverlay>
    </main>
    </DndContext>
  );
}
