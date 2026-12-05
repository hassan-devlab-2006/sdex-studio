"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExportDialog } from "./ExportDialog";
import type { Device, DragMode, ForgeProject, Selection } from "@/lib/ast/types";
import { countNodes, findNode } from "@/lib/ast/ops";
import { PreviewFrame, type PreviewHandlers } from "./Preview";
import { Icon } from "./Icon";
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
function DragHint({ text }: { text: string }) { return <p className="px-4 pb-2 text-[11px] leading-[1.5] text-[#8e8e9a]">{text}</p>; }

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
    <button type="button" key={id} data-testid={`sp-tab-${id}`} onClick={() => setTab(id)} className={`h-[30px] flex-1 whitespace-nowrap rounded-[8px] px-1 text-[11.5px] font-medium ${tab === id ? "bg-[#2a2a31] text-white" : "text-[#9a9aa6] hover:text-white"}`}>{TAB_LABEL[id]}</button>
  );
  const drag = (mime: string, payload: unknown) => ({ draggable: true, onDragStart: (e: React.DragEvent<Element>) => { e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData(mime, JSON.stringify(payload)); e.dataTransfer.setData("text/plain", "forge"); } });
  const ql = q.trim().toLowerCase();
  const tpls = TEMPLATE_CATALOG.filter((t) => !ql || (t.name + " " + t.categoryLabel).toLowerCase().includes(ql));
  const packs = PACKS.filter((p) => fam === "all" || p.kind === fam);
  const flats = CHARS2D.filter((c) => fam === "all" || fam === `g:${c.group}`);
  return (
    <>
      <aside aria-hidden={!open} inert={!open} data-testid="picker-drawer" onClick={(e) => e.stopPropagation()}
        className={`fixed right-0 top-0 z-[90] flex h-full w-[min(360px,92vw)] flex-col border-l border-[#2b2b32] bg-[#18181b] shadow-[-20px_0_50px_rgba(0,0,0,0.45)] transition-transform duration-200 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex flex-none items-center justify-between px-4 pb-2 pt-4">
          <p className="text-[14px] font-semibold text-[#f2f2f4]">Side picker</p>
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="h-[28px] w-[28px] rounded-[8px] text-[16px] text-[#9a9aa6] hover:bg-[#26262c] hover:text-white">×</button>
        </div>
        <div className="mx-4 mb-3 flex flex-none gap-1 rounded-[10px] bg-[#202024] p-1">{(["plat", "char", "skin", "anim", "mine"] as PTab[]).map(tabBtn)}</div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-6">
          {open && tab === "plat" && (<>
            <DragHint text={last ? `Added ${last}. Each pick swaps into the other preview, top then bottom.` : "Every platform project. Each pick swaps into a preview, alternating top and bottom."} />
            <div className="px-4 pb-3"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search platform projects" className="h-[32px] w-full rounded-[8px] border border-[#2b2b32] bg-[#111113] px-3 text-[12px] text-white outline-none placeholder:text-[#6f6f7b] focus:border-[#5a5a66]" /></div>
            <div className="grid content-start gap-3 px-4">
              {tpls.map((t) => (
                <button type="button" key={t.id} data-testid="sp-platform-item" onClick={() => setLast(onPlatform(t.id))} className="group overflow-hidden rounded-[12px] border border-[#2b2b30] bg-[#19191c] text-start transition hover:border-[#4a4a56]">
                  <div className="pointer-events-none"><Lazy h={130}>{() => <TemplateThumb id={t.id} width={330} height={130} scale={0.28} />}</Lazy></div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2"><span className="truncate text-[13px] font-medium text-[#ededf1]">{t.name}</span><span className="flex-none text-[10.5px] text-[#8e8e9a]">{t.categoryLabel}</span></div>
                </button>
              ))}
              {!tpls.length && <p className="py-6 text-center text-[12px] text-[#8e8e9a]">Nothing matches.</p>}
            </div>
          </>)}
          {open && tab === "char" && (<>
            <DragHint text="Drag a character onto a preview and it lands where you drop it, already animated. Tap to add it to the selected spot." />
            <div className="flex flex-wrap gap-1 px-4 pb-3">
              {[{ id: "all", label: "All" }, ...CHAR2D_GROUPS.map((g) => ({ id: `g:${g}`, label: g })), ...PACK_FAMILIES.map((f) => ({ id: f.id, label: `3D ${f.label}` }))].map((f) => (
                <button type="button" key={f.id} onClick={() => setFam(f.id)} className={`rounded-full border px-2.5 py-[3px] text-[11px] ${fam === f.id ? "border-[#ededf1] bg-[#ededf1] text-[#18181b]" : "border-[#2b2b34] text-[#b9b9c3] hover:border-[#4a4a56]"}`}>{f.label}</button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 px-4">
              {flats.map((c) => (
                <button type="button" key={c.id} data-testid="sp-char-item" title={`${c.name}. ${c.credit}`} {...drag("application/x-forge-json", charNode(c))} onClick={() => onInsertChar(charNode(c), c.name)} className="overflow-hidden rounded-[10px] border border-[#2b2b30] bg-[#202024] text-start hover:border-[#5a5a66]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/characters/${c.id}.${c.animated ? "svg" : "png"}`} alt={c.name} loading="lazy" draggable={false} className="forge-keep block h-[84px] w-full object-contain" />
                  <span className="block truncate px-1.5 text-[10px] text-[#d5d5dc]">{c.name}</span>
                  <span className="block truncate px-1.5 pb-1.5 text-[8.5px] text-[#7a7a86]">{c.group === "SDEX Plush" ? "SDEX original" : c.credit.replace("Style inspired by ", "").replace(/\. Design belongs to /, " / ")}</span>
                </button>
              ))}
              {!fam.startsWith("g:") && packs.map((p) => (
                <button type="button" key={p.id} data-testid="sp-char-item" title={p.name} {...drag("application/x-forge-json", packNode(p))} onClick={() => onInsertChar(packNode(p), p.name)} className="overflow-hidden rounded-[10px] border border-[#2b2b30] bg-[#202024] hover:border-[#5a5a66]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/mascots/${p.id}.png`} alt={p.name} loading="lazy" draggable={false} className="forge-keep block h-[84px] w-full object-contain" />
                  <span className="block truncate px-1.5 pb-1.5 text-[10px] text-[#c9c9d2]">{p.name}</span>
                </button>
              ))}
            </div>
          </>)}
          {open && tab === "skin" && (<>
            <DragHint text="Drag a skin onto a character in a preview to restyle it. Tap to apply it to the selected character." />
            <div className="grid grid-cols-2 gap-2 px-4">
              {SKINS.map((k) => (
                <button type="button" key={k.id} data-testid="sp-skin-item" {...drag("application/x-forge-skin", { props: k.props, name: k.name })} onClick={() => onSkin(k.props, k.name)} className="rounded-[10px] border border-[#2b2b30] bg-[#19191c] p-3 text-start hover:border-[#5a5a66]">
                  <span className="mb-2 flex gap-1.5">{[k.props.bodyColor, k.props.outfitColor, k.props.glowColor, k.props.hatColor].map((c, i) => <span key={i} className="h-[18px] flex-1 rounded-[5px] border border-white/10" style={{ background: c }} />)}</span>
                  <span className="block text-[12.5px] font-medium text-[#ededf1]">{k.name}</span>
                  <span className="block text-[10.5px] capitalize text-[#8e8e9a]">{k.props.outfit}{k.props.hat !== "none" ? ` · ${k.props.hat}` : ""}</span>
                </button>
              ))}
            </div>
          </>)}
          {open && tab === "anim" && (<>
            <DragHint text="Drag a motion onto a character to make it move that way. Tap to apply it to the selected character." />
            <div className="grid grid-cols-2 gap-2 px-4">
              {ANIMS.filter((a) => a.id !== "none").map((a) => (
                <button type="button" key={a.id} data-testid="sp-anim-item" {...drag("application/x-forge-anim", { anim: a.id, name: a.label })} onClick={() => onAnim(a.id, a.label)} className="rounded-[10px] border border-[#2b2b30] bg-[#19191c] px-3 py-2.5 text-start hover:border-[#5a5a66]">
                  <span className="block text-[12.5px] font-medium text-[#ededf1]">{a.label}</span>
                  <span className="block text-[10.5px] text-[#8e8e9a]">{ANIM_HINT[a.id] ?? "Motion"}</span>
                </button>
              ))}
            </div>
          </>)}
          {open && tab === "mine" && (
            <div className="grid content-start gap-3 px-4">
              {projects.map((p) => (
                <button type="button" key={p.id} onClick={() => { setOpen(false); onProject(p.id); }} className={`group overflow-hidden rounded-[12px] border text-start transition ${p.id === currentId ? "border-[#8a8a96]" : "border-[#2b2b30] hover:border-[#4a4a56]"} bg-[#19191c]`}>
                  <div className="pointer-events-none"><Lazy h={130}>{() => <Frame node={p.ast} width={330} height={130} scale={0.28} />}</Lazy></div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2"><span className="truncate text-[13px] font-medium text-[#ededf1]">{p.name}</span>{p.id === currentId && <span className="flex-none text-[10.5px] text-[#9a9aa6]">Showing</span>}</div>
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
  const [codeFor, setCodeFor] = useState<string | null>(null);
  const altRef = useRef(0);
  const targetProject = dropTarget ? projects.find((p) => p.id === dropTarget.projectId) : null;
  const targetNode = targetProject && dropTarget ? findNode(targetProject.ast, dropTarget.nodeId) : null;

  return (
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
      <div className={`relative h-[42px] flex-none items-center gap-3 overflow-x-auto whitespace-nowrap border-b border-[#2b2b30] bg-[#161618] px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${compact ? "hidden" : "flex"}`}>
        <button
          onClick={() => setLive((v) => !v)}
          className={`h-[26px] rounded-[7px] border px-2.5 text-[11px] ${live ? "border-[#3a3a44] bg-[#f2f2f4] text-[#18181b]" : "border-[#2b2b30] bg-[#1d1d21] text-[#b9b9c3]"}`}
        >
          {live ? "Try it: on" : "Try it"}
        </button>


        <div className={compact ? "hidden" : "flex items-center gap-1 rounded-[6px] border border-[#2b2b30] bg-[#1d1d21] p-0.5"}>
          <span className="px-1.5 text-[9px] tracking-[0.08em] text-[#8e8e9a] uppercase">Drag mode</span>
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
              className={`h-[22px] rounded-[4px] px-2 text-[10.5px] ${
                mode === id ? "bg-[#2a2a30] text-[#ededf1]" : "text-[#92929e] hover:text-[#b9b9c3]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {!compact && selectionActions}
          {dragging ? (
            <span className="rounded-[5px] border border-[#2f2f39] bg-[#232328] px-2 py-1 text-[10.5px] text-[#d5d5dc]">
              {targetNode ? (dropTarget?.place === "before" ? `Drop above ${targetNode.name}` : dropTarget?.place === "after" ? `Drop below ${targetNode.name}` : `Drop into ${targetNode.name}`) : "Drop on a project preview"}
            </span>
          ) : (
            <span className="hidden whitespace-nowrap text-[10.5px] text-[#8c8c98] min-[1500px]:inline">Drag between previews</span>
          )}
          <span className="hidden rounded-[5px] border border-[#2b2b30] px-2 py-1 text-[10px] text-[#92929e] min-[1400px]:inline">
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
                  className={`flex h-[30px] items-center gap-2 rounded-t-[7px] border border-b-0 px-2.5 text-[11.5px] ${
                    active
                      ? "border-[#2b2b30] bg-[#1e1e22] text-[#cfcfd7]"
                      : "border-transparent bg-transparent text-[#8a8a96] hover:text-[#b9b9c3]"
                  }`}
                >
                  <span className={`h-[5px] w-[5px] rounded-full ${active ? "bg-[#d8d8e0]" : "bg-[#8e8e9a]"}`} />
                  {project.name}
                </button>
                <button type="button" data-testid="project-picker" aria-label="Open the side picker" title="Characters, skins, animations and platform projects"
                  onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent("forge-open-picker")); }}
                  className="mb-1 flex h-[22px] items-center gap-1 rounded-[5px] border border-[#2c2c34] bg-[#1d1d21] px-1.5 text-[10px] text-[#b9b9c3] hover:text-white">▾{compact ? "" : <span>Library</span>}</button>
                <button
                  onClick={(event) => { event.stopPropagation(); onChoosePlatform?.(project.id); }}
                  data-testid="choose-platform"
                  title="Choose from platform templates"
                  className="mb-1 ml-1 h-[22px] whitespace-nowrap rounded-[5px] border border-[#3a3a44] bg-[#242429] px-2 text-[10px] text-[#e6e6ec] hover:border-[#f3f3f5]"
                >
                  {compact ? "Templates" : "Choose a template"}
                </button>
                <button type="button" data-testid="code-open" title="Show the full project code, updated live"
                  onClick={(e) => { e.stopPropagation(); setCodeFor((c) => (c === project.id ? null : project.id)); }}
                  className={`mb-1 ml-1 h-[22px] rounded-[5px] border px-2 font-mono text-[10px] ${codeFor === project.id ? "border-[#f3f3f5] bg-[#f3f3f5] text-[#18181a]" : "border-[#3a3a44] bg-[#242429] text-[#e6e6ec] hover:border-[#f3f3f5]"}`}>{"</>"}{compact ? "" : " Code"}</button>
                <span className="mb-1.5 ml-1 text-[9px] text-[#8a8a96]">{countNodes(project.ast)} nodes</span>
                <button type="button" data-testid="try-toggle" title="Try: clicks inside the preview work like the real site (nothing is selected). Switch off to select and edit parts. Different from Preview, which opens the template full screen."
                  onClick={(e) => { e.stopPropagation(); onSelectProject(project.id); setLive((v) => !v); }}
                  className={`mb-1 ml-1 h-[22px] whitespace-nowrap rounded-[5px] border px-2 text-[10px] ${live ? "border-[#f3f3f5] bg-[#f3f3f5] text-[#18181a]" : "border-[#3a3a44] bg-[#242429] text-[#e6e6ec] hover:border-[#f3f3f5]"}`}>{live ? "Try: on" : "Try"}</button>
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
                className={`${compact ? "overflow-auto" : "overflow-hidden"} rounded-[0_9px_9px_9px] border bg-[#18181b] shadow-[0_18px_50px_rgba(0,0,0,0.55)] ${
                  active ? "border-[#2a2a33]" : "border-[#2b2b30]"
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
    </main>
  );
}
