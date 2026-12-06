"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ForgeNode, ForgeProject } from "@/lib/ast/types";
import { uid } from "@/lib/ast/types";
import { ELEMENTS } from "@/lib/ast/registry";
import { ICONS } from "@/lib/ast/icons";
import { FONTS } from "@/lib/ast/fonts";
import { ELEMENT_GROUPS } from "@/lib/ast/element-styles";
import { Icon } from "./Icon";
import { TEMPLATE_CATALOG, CATALOG_CATEGORIES } from "@/lib/ast/templates/catalog";
import { loadTemplateBuild } from "@/lib/ast/templates/loaders";
import { PACKS, packNode } from "@/lib/ast/mascotPacks";
import { CHARS2D, charNode } from "@/lib/ast/characters";
import { PreviewFrame, type PreviewHandlers } from "./Preview";
import { AgentStatusPill } from "./Transparency";
import { BrandCard } from "./PhoneGate";
import { ThemeToggle } from "./ThemeToggle";
import { AssetBrowser } from "./AssetBrowser";
import { catChips, TEMPLATE_CAT_LABELS, type AssetItem, type AssetKind } from "@/lib/assets/catalog";
import { PIECE_COUNT } from "@/lib/ast/pieces";
import { PartsBrowser } from "./PartsBrowser";

export type StartItem =
  | { kind: "template"; name: string; node: ForgeNode }
  | { kind: "piece"; name: string; node: ForgeNode }
  | { kind: "font"; name: string; stack: string };

const NOOP: PreviewHandlers = { selectedId: null, onSelect: () => {}, onNodeDragStart: () => {}, onNodeDragOver: () => {}, onNodeDrop: () => {}, onDragEnd: () => {} };

/** Renders its child only once it scrolls near the screen, so a feed of 100+ cards stays light. */
export function Lazy({ children, h }: { children: () => React.ReactNode; h: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} style={{ height: h }} className="w-full overflow-hidden">{on ? children() : null}</div>;
}

export function TemplateThumb({ id, width, height, scale }: { id: string; width: number; height: number; scale: number }) {
  const [node, setNode] = useState<ForgeNode | null>(null);
  useEffect(() => {
    let live = true;
    void loadTemplateBuild(id).then((b) => { if (live && b) setNode(b()); });
    return () => { live = false; };
  }, [id]);
  if (!node) return <div style={{ width, height }} className="bg-[var(--bg-raised)]" />;
  return <Frame node={node} width={width} height={height} scale={scale} />;
}

export function Frame({ node, width, height, scale }: { node: ForgeNode; width: number; height: number; scale: number }) {
  // One fixed, legible scale for every card. The page keeps its own width and is anchored at its
  // top-left corner, so the crop always starts at the page's left edge and only the right can be cut.
  const box = useMemo<ForgeNode>(
    () => ({ ...node, style: { ...node.style, flex: "none", margin: "0", alignSelf: "flex-start" } }),
    [node],
  );
  return (
    <div className="pointer-events-none relative overflow-hidden" style={{ width, height }}>
      <div style={{ width: width / scale, height: height / scale, overflow: "hidden", transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <div style={{ width: "max-content", minWidth: width / scale, minHeight: height / scale }}>
          <PreviewFrame node={box} handlers={NOOP} />
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: 22, background: "linear-gradient(to bottom, rgba(25,25,28,0), rgba(25,25,28,.9))" }} />
    </div>
  );
}

type Kind = "project" | "parts" | "template" | "mascot" | "element" | "icon" | "font";
type Card = { key: string; kind: Kind; title: string; sub: string; action: string; thumb: React.ReactNode; run: () => void; cat?: string };
const KIND_LABEL: Record<Kind, string> = { project: "Project", parts: "Part", template: "Template", mascot: "Mascot", element: "UI element", icon: "Icon", font: "Font" };
const TABS: { id: Kind; label: string; blurb: string }[] = [
  { id: "project", label: "Projects", blurb: "All your projects are here, the ones you made and saved. Open one to keep editing." },
  { id: "parts", label: "Parts", blurb: "Pieces cut from real product interfaces. Open a kind, click a piece, and it starts a project with that piece on the canvas." },
  { id: "template", label: "Templates", blurb: "Real product web UIs to start from. Pick one to begin a new project." }, { id: "mascot", label: "Mascots", blurb: "3D characters, dressed and ready. Rotate them in the editor." },
  { id: "element", label: "UI elements", blurb: "Buttons, cards, inputs and more. Add one to a new project." }, { id: "icon", label: "Icons", blurb: "Clean line icons. Start a project with one." }, { id: "font", label: "Fonts", blurb: "Fonts that apply to a whole project." },
];
const T_H = 170;

/**
 * A frameless window has no system buttons, so the shell needs these here too: without them the
 * home screen has no way to minimize or close the app.
 */
function DesktopWindowButtons() {
  const [hasBridge, setHasBridge] = useState(false);
  useEffect(() => {
    setHasBridge(typeof (window as unknown as { forgeDesktop?: { window?: unknown } }).forgeDesktop?.window === "function");
  }, []);
  if (hasBridge || !hasBridge) return null; // the system draws the caption buttons (titleBarOverlay)
  const send = (action: string) => {
    const bridge = (window as unknown as { forgeDesktop?: { window?: (a: string) => void } }).forgeDesktop;
    bridge?.window?.(action);
  };
  return (
    <div className="ml-1 flex items-center gap-1 border-l border-[color:var(--line-1)] pl-2">
      {[["minimize", "Minimize"], ["maximize", "Maximize"], ["close", "Close"]].map(([id, label]) => (
        <button
          key={id}
          type="button"
          data-testid={`home-win-${id}`}
          aria-label={label}
          title={label}
          onClick={() => send(id)}
          className={`flex h-[26px] w-[34px] items-center justify-center rounded-[var(--radius-sm)] text-[color:var(--fg-3)] ${id === "close" ? "hover:bg-[var(--danger)] hover:text-white" : "hover:bg-[var(--bg-4)] hover:text-[color:var(--fg-1)]"}`}
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            {id === "minimize" ? <path d="M2 5h6" /> : id === "maximize" ? <rect x="2" y="2" width="6" height="6" rx="1" /> : <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" />}
          </svg>
        </button>
      ))}
    </div>
  );
}

export function HomeScreen({ projects, onOpen, onStart, onGuide, initialTab, onDeleteMany, onAdopt, downloadMode, onDownloadTemplate, onExitDownload, firstRun, onTemplates, onImport, onBlank }: { onDeleteMany?: (ids: string[]) => void; initialTab?: Kind; projects: ForgeProject[]; onOpen: (id: string) => void; onStart: (item: StartItem) => void; onGuide: () => void; onPricing?: () => void; onAdopt?: (code: string) => Promise<string | null>; downloadMode?: boolean; onDownloadTemplate?: (item: { kind: "template"; name: string; node: ForgeNode }) => void; onExitDownload?: () => void; firstRun?: boolean; onTemplates?: () => void; onImport?: () => void; onBlank?: () => void }) {
  // A first run opens on the parts, not on an empty project list: the 4,119 pieces are the only
  // thing here that is ready to use before the person has made anything.
  const [tab, setTab] = useState<Kind>(() => (initialTab ?? (firstRun ? "parts" : "project")));
  const [tcat, setTcat] = useState<string>("all");
  const [q, setQ] = useState("");
  const [nar, setNar] = useState(false);
  useEffect(() => { const r = () => setNar(window.innerWidth < 900); r(); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }, []);
  const [sel, setSel] = useState<string[]>([]);
  const [adoptOpen, setAdoptOpen] = useState(false);
  const [adoptCode, setAdoptCode] = useState("");
  const [adoptErr, setAdoptErr] = useState<string | null>(null);
  const [adoptBusy, setAdoptBusy] = useState(false);
  const adopt = async () => {
    if (!onAdopt) return;
    setAdoptBusy(true);
    setAdoptErr(await onAdopt(adoptCode));
    setAdoptBusy(false);
  };
  const pressRef = useRef<{ t: number; fired: boolean }>({ t: 0, fired: false });
  const toggle = (id: string) => setSel((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const selecting = sel.length > 0;

  const cards = useMemo(() => {
    const iconNode = (name: string): ForgeNode => ({ id: uid("icon"), type: "Icon", name: `${name} icon`, props: { ...(ELEMENTS.Icon.defaults.props ?? {}), name }, style: { ...(ELEMENTS.Icon.defaults.style ?? {}) }, children: [] });
    const by: Record<Kind, Card[]> = { project: [], parts: [], template: [], mascot: [], element: [], icon: [], font: [] };
    for (const p of projects) {
      by.project.push({ key: "p" + p.id, kind: "project", title: p.name, sub: "Open and keep editing", action: "Open",
        thumb: <Lazy h={T_H}>{() => <Frame node={p.ast} width={300} height={T_H} scale={0.3} />}</Lazy>, run: () => onOpen(p.id) });
    }
    // In download mode a template card saves the company's interface to the device instead of
    // starting a project from it, so the gallery is the same gallery either way.
    const save = downloadMode && !!onDownloadTemplate;
    for (const t of TEMPLATE_CATALOG) {
      by.template.push({ key: "t" + t.id, kind: "template", title: t.name, sub: t.categoryLabel, action: save ? "Download" : "Start from this", cat: t.category as string,
        thumb: <Lazy h={T_H}>{() => <TemplateThumb id={t.id} width={300} height={T_H} scale={0.3} />}</Lazy>,
        run: () => { void loadTemplateBuild(t.id).then((b) => { if (!b) return; const node = b(); if (save) onDownloadTemplate({ kind: "template", name: t.name, node }); else onStart({ kind: "template", name: t.name, node }); }); } });
    }
    for (const c of CHARS2D) {
      by.mascot.push({ key: "c" + c.id, kind: "mascot", title: c.name, sub: c.credit, action: "Use in a new project",
        thumb: <div className="forge-keep flex h-full w-full items-center justify-center bg-[var(--bg-raised)]" style={{ height: T_H }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img loading="lazy" decoding="async" src={c.animated ? `/characters/${c.id}.svg` : `/characters/${c.id}.png`} alt="" draggable={false} className="h-full w-full object-contain p-2" /></div>,
        run: () => onStart({ kind: "piece", name: c.name, node: charNode(c) }) });
    }
    for (const pk of PACKS) {
      by.mascot.push({ key: "m" + pk.id, kind: "mascot", title: pk.name, sub: `3D mascot, ${pk.props.anim} animation`, action: "Use in a new project",
        thumb: <div className="forge-keep flex h-full w-full items-center justify-center bg-[var(--bg-raised)]" style={{ height: T_H }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img loading="lazy" decoding="async" src={`/mascots/${pk.id}.png`} alt="" draggable={false} className="h-full object-contain" /></div>,
        run: () => onStart({ kind: "piece", name: pk.name, node: packNode(pk) }) });
    }
    for (const g of ELEMENT_GROUPS) for (const it of g.items) {
      by.element.push({ key: "e" + it.id, kind: "element", title: it.name, sub: g.name, action: "Use in a new project",
        thumb: <Lazy h={T_H}>{() => <div className="flex h-full items-center justify-center bg-[var(--bg-2)] p-3"><Frame node={it.build()} width={260} height={T_H - 24} scale={1} /></div>}</Lazy>, run: () => onStart({ kind: "piece", name: it.name, node: it.build() }) });
    }
    for (const ic of ICONS) {
      by.icon.push({ key: "i" + ic.id, kind: "icon", title: ic.label, sub: "Icon", action: "Use in a new project",
        thumb: <div className="flex items-center justify-center bg-[var(--bg-2)] text-[color:var(--fg-1)]" style={{ height: T_H }}><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ic.inner }} /></div>,
        run: () => onStart({ kind: "piece", name: ic.label, node: iconNode(ic.id) }) });
    }
    for (const f of FONTS) {
      by.font.push({ key: "f" + f.id, kind: "font", title: f.label, sub: `Font, ${f.note}`, action: "Use in a new project",
        thumb: <div className="flex flex-col items-center justify-center gap-1 bg-[var(--bg-2)] text-[color:var(--fg-1)]" style={{ height: T_H, fontFamily: f.stack }}><span className="text-[54px] leading-none">Ag</span><span className="text-[length:var(--text-md)] text-[color:var(--fg-3)]">The quick brown fox</span></div>,
        run: () => onStart({ kind: "font", name: f.label, stack: f.stack }) });
    }
    return by;
  }, [projects, onOpen, onStart, downloadMode, onDownloadTemplate]);

  // The library tabs render the shared AssetBrowser, so the home feed, the library panel and the
  // canvas picker all search, filter and draw cards the same way. Projects stay out of it: they
  // are the person's documents, not catalogue items, and they carry selection of their own.
  const { assets, thumbs } = useMemo(() => {
    const thumbs = new Map<string, React.ReactNode>();
    const assets: AssetItem[] = [];
    for (const k of ["template", "mascot", "element", "icon", "font"] as const) {
      for (const c of cards[k]) {
        const id = c.key.slice(1);
        thumbs.set(id, c.thumb);
        assets.push({ id, kind: (k === "mascot" ? "character" : k) as AssetKind, title: c.title, meta: c.sub, cat: c.cat, pick: c.run });
      }
    }
    return { assets, thumbs };
  }, [cards]);
  const tabKind: AssetKind = tab === "mascot" ? "character" : (tab as AssetKind);

  const needle = q.trim().toLowerCase();
  const feed = useMemo(() => {
    const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
    const nn = norm(needle);
    const match = (c: Card) => !needle || (c.title + " " + c.sub + " " + KIND_LABEL[c.kind]).toLowerCase().includes(needle) || norm(c.title + " " + c.sub).includes(nn);
    let list = cards[tab].filter(match);
    if (tab === "template" && tcat !== "all" && !needle) list = list.filter((c) => c.cat === tcat);
    if (needle) {
      const rank = (c: Card) => { const t = norm(c.title); return t === nn ? 0 : t.startsWith(nn + " ") ? 1 : t.startsWith(nn) ? 2 : t.includes(nn) ? 3 : 4; };
      list = list.map((c, i) => ({ c, i, r: rank(c) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.c);
    }
    return list;
  }, [cards, tab, needle, tcat]);

  // Templates tab: domain chips + grouped sections. Chips come from the live catalog, so
  // domains with zero visible brands (hidden until they have real photos) never appear.
  const tchips = useMemo(() => CATALOG_CATEGORIES.filter((c) => cards.template.some((k) => k.cat === c.id)), [cards]);
  const tsections = useMemo(() => {
    if (tab !== "template" || tcat !== "all" || needle) return [];
    return tchips.map((c) => ({ id: c.id, label: c.label, items: feed.filter((k) => k.cat === c.id) })).filter((sec) => sec.items.length);
  }, [tab, tcat, needle, tchips, feed]);

  const renderCard = (c: Card) => (
                <div key={c.key} role="button" tabIndex={0} data-testid={c.kind === "project" ? "proj-card" : undefined}
                  onClick={() => { if (c.kind === "project") { const id = c.key.slice(1); if (pressRef.current.fired) { pressRef.current.fired = false; return; } if (selecting) { toggle(id); return; } } c.run(); }}
                  onPointerDown={() => { if (c.kind !== "project") return; const id = c.key.slice(1); pressRef.current.fired = false; window.clearTimeout(pressRef.current.t); pressRef.current.t = window.setTimeout(() => { pressRef.current.fired = true; toggle(id); }, 480); }}
                  onPointerUp={() => window.clearTimeout(pressRef.current.t)} onPointerLeave={() => window.clearTimeout(pressRef.current.t)} onPointerCancel={() => window.clearTimeout(pressRef.current.t)}
                  onContextMenu={(e) => { if (c.kind === "project") e.preventDefault(); }}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.run(); } }} className="group relative cursor-pointer select-none text-left outline-none focus-visible:ring-1 focus-visible:ring-[var(--fg-4)] rounded-[var(--radius-lg)]">
                  {c.kind === "project" && (
                    <button type="button" aria-label="Select project" data-testid="proj-check" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); toggle(c.key.slice(1)); }}
                      className={`absolute left-2 top-2 z-10 flex h-[24px] w-[24px] items-center justify-center rounded-full border text-[length:var(--text-md)] transition ${sel.includes(c.key.slice(1)) ? "border-[color:var(--accent)] bg-[var(--accent)] text-[color:var(--bg-0)] opacity-100" : `border-[color:var(--fg-4)] bg-[var(--bg-2)]/80 text-transparent ${selecting ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}`}>✓</button>
                  )}
                  <div className="overflow-hidden rounded-[var(--radius-lg)] bg-[var(--bg-raised)] transition group-hover:border-[color:var(--line-3)]"><div className="pointer-events-none">{c.thumb}</div></div>
                  <div className="mt-2 flex items-start justify-between gap-2 px-0.5">
                    <div className="min-w-0">
                      <div className="truncate text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{c.title}</div>
                      <div className="truncate text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{KIND_LABEL[c.kind]} · {c.sub}</div>
                    </div>
                    <span className="mt-0.5 flex-none rounded-full border border-[color:var(--line-1)] px-2 py-[2px] text-[length:var(--text-xs)] text-[color:var(--fg-2)] opacity-0 transition group-hover:opacity-100">{c.action}</span>
                  </div>
                </div>
  );

  return (
    <div className="fixed inset-y-0 left-0 right-0 z-[60] flex flex-col bg-[var(--bg-0)] text-[color:var(--fg-1)]" data-testid="home">
      <header className="flex h-14 flex-none items-center gap-4 border-b border-[color:var(--line-1)] bg-[var(--bg-1)] px-5">
        {/* The window frame already names the app, so the home header starts with the search. */}
        <div className={nar ? "hidden" : "w-[228px]"} />
        {tab === "project" && (
          <div className={`flex h-[36px] items-center rounded-full ${nar ? "min-w-0 flex-1" : "mx-auto w-[520px]"} bg-[var(--bg-raised)] px-4`}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" className="w-full bg-transparent text-[length:var(--text-md)] text-[color:var(--fg-2)] outline-none placeholder:text-[color:var(--fg-3)]" />
          </div>
        )}
        <div className={`ml-auto flex items-center justify-end gap-2 whitespace-nowrap ${nar ? "" : "w-[470px]"}`}>
          {/* Two small doors out of the library, on the side where they are always in reach: ready-made
              templates for someone who wants one, and the person's own folder, repository or file for
              someone who does not. Neither is a step in front of the other. */}
          {onTemplates && (
            <button type="button" data-testid="home-templates" onClick={onTemplates} title="Ready-made templates: download one, or start a project from one"
              className="flex h-[30px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-raised)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-3)] hover:text-[color:var(--fg-1)]">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 11l5 5 5-5M4 21h16" /></svg>
              Templates
            </button>
          )}
          {onImport && (
            <button type="button" data-testid="home-add-own" onClick={onImport} title="Bring in your own project: a folder, a repository, or a template file you downloaded"
              className="flex h-[30px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-raised)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-3)] hover:text-[color:var(--fg-1)]">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21V9M7 13l5-5 5 5M4 3h16" /></svg>
              Add your own
            </button>
          )}
          {!nar && <ThemeToggle />}
          {!nar && <AgentStatusPill onOpen={onGuide} />}
          <DesktopWindowButtons />
        </div>
      </header>
      <nav aria-label="Sections" className="flex flex-none items-center gap-1 overflow-x-auto border-b border-[color:var(--line-1)] bg-[var(--bg-1)] px-5">
        {TABS.map((t) => (
          <button type="button" key={t.id} onClick={() => setTab(t.id)} aria-current={tab === t.id ? "page" : undefined} className={`-mb-px flex h-[44px] flex-none items-center gap-2 border-b-2 px-4 text-[length:var(--text-md)] ${tab === t.id ? "border-[color:var(--text-primary)] font-medium text-[color:var(--fg-1)]" : "border-transparent text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"}`}>{t.label}<span className="rounded-full bg-[#222226] px-1.5 py-[1px] text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{t.id === "parts" ? PIECE_COUNT.toLocaleString() : cards[t.id].length}</span></button>
        ))}
      </nav>
      {selecting && tab === "project" && (
        <div data-testid="sel-bar" className="flex flex-none items-center gap-3 border-b border-[color:var(--line-1)] bg-[var(--bg-2)] px-5 py-2 text-[length:var(--text-md)]">
          <span className="font-medium">{sel.length} selected</span>
          <button type="button" onClick={() => setSel(projects.map((p) => p.id))} className="text-[color:var(--fg-2)] underline-offset-2 hover:underline">Select all</button>
          <button type="button" onClick={() => setSel([])} className="text-[color:var(--fg-2)] underline-offset-2 hover:underline">Cancel</button>
          <button type="button" data-testid="sel-delete" aria-label="Delete selected" onClick={() => { if (window.confirm(`Move ${sel.length} project${sel.length === 1 ? "" : "s"} to Trash? You can restore from the Trash in the menu.`)) { onDeleteMany?.(sel); setSel([]); } }} className="ml-auto flex h-[32px] items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--danger)] px-3 text-[length:var(--text-md)] font-semibold text-white hover:bg-[var(--danger)]">✕ Delete</button>
        </div>
      )}
      <div key={tab} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-none px-5 pt-5">
          {tab === "project" && projects.length > 0 && (
            <div className="mb-4" data-testid="home-brand">
              <BrandCard height={250} />
              <p className="mx-auto mt-2.5 max-w-[340px] text-center text-[length:var(--text-sm)] leading-relaxed text-[color:var(--fg-3)]">Build web interfaces visually, drop in 3D characters, and export real React code. Everything stays on this machine: your projects, your files, your code.</p>
            </div>
          )}
          {downloadMode && tab === "template" && (
            <div data-testid="download-banner" className="mb-4 flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-raised)] px-3 py-2 text-[length:var(--text-md)] text-[color:var(--fg-2)]">
              <span>Download mode: pick a template and its code saves to your device as a .zip.</span>
              {onExitDownload && <button type="button" data-testid="download-done" onClick={onExitDownload} className="ml-auto h-[26px] flex-none rounded-[var(--radius-sm)] border border-[color:var(--line-2)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:bg-[var(--bg-2)]">Done</button>}
            </div>
          )}
          <div className="mb-4"><h1 className="text-[length:var(--text-2xl)] font-semibold tracking-[-0.01em]">{TABS.find((t) => t.id === tab)?.label}</h1><p className="mt-0.5 max-w-[760px] text-[length:var(--text-md)] leading-relaxed text-[color:var(--fg-3)]">{TABS.find((t) => t.id === tab)?.blurb}{tab === "project" ? " Press and hold a project to select several and delete them." : ""}</p></div>
        </div>
        {tab === "project" ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
            {feed.length === 0 ? (
              q.trim() ? <p className="mt-24 text-center text-[length:var(--text-md)] text-[color:var(--fg-3)]">Nothing matches &ldquo;{q}&rdquo;. Try a different word.</p> : (
                <div data-testid="empty-projects" className="mx-auto mt-2 max-w-[420px] rounded-[var(--radius-lg)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-8 py-10 text-center">
                  <span className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-3)]">
                    <Icon name="components" size={22} />
                  </span>
                  <p className="text-[length:var(--text-2xl)] font-semibold tracking-[-0.01em] text-[color:var(--fg-1)]">No projects yet</p>
                  <p className="mt-2 text-[length:var(--text-lg)] leading-relaxed text-[color:var(--fg-3)]">Projects live on this machine and only you open them. Bring in your own, or start from a part or a template. Nothing is here until you make it.</p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    {onImport && (
                      <button type="button" data-testid="empty-add-own" onClick={onImport} className="h-9 rounded-[var(--radius-md)] bg-[var(--fg-1)] px-4 text-[length:var(--text-lg)] font-semibold text-[color:var(--bg-0)] hover:bg-white">Add your own project</button>
                    )}
                    <button type="button" onClick={() => setTab("parts")} className="h-9 rounded-[var(--radius-md)] border border-[color:var(--line-2)] px-4 text-[length:var(--text-lg)] font-medium text-[color:var(--fg-1)] hover:bg-[var(--bg-3)]">Start from a part</button>
                    <button type="button" onClick={() => setTab("template")} className="h-9 rounded-[var(--radius-md)] border border-[color:var(--line-2)] px-4 text-[length:var(--text-lg)] font-medium text-[color:var(--fg-1)] hover:bg-[var(--bg-3)]">Start from a template</button>
                  </div>
                  {onBlank && (
                    <button type="button" data-testid="empty-blank" onClick={onBlank} className="mt-3 text-[length:var(--text-md)] text-[color:var(--fg-3)] underline-offset-2 hover:text-[color:var(--fg-1)] hover:underline">Or open an empty project</button>
                  )}
                </div>
              )
            ) : (
              <div className="grid gap-x-4 gap-y-6" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
                {feed.map(renderCard)}
              </div>
            )}
            {onAdopt && (
              <div data-testid="adopt-agent-project" className="mb-5 mt-6 rounded-[var(--radius-md)] bg-[var(--bg-raised)] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">An agent built a project for you?</div>
                    <div className="mt-0.5 text-[length:var(--text-sm)] leading-snug text-[color:var(--fg-3)]">Paste the connection code it gave you (projectId.key) and the project opens here, ready to edit.</div>
                  </div>
                  {!adoptOpen && (
                    <button type="button" onClick={() => { setAdoptOpen(true); setAdoptErr(null); }} className="h-[32px] flex-none rounded-[var(--radius-md)] border border-[color:var(--line-2)] px-3 text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)] hover:bg-[#232327]">Open with a code</button>
                  )}
                </div>
                {adoptOpen && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <input
                      value={adoptCode}
                      onChange={(e) => { setAdoptCode(e.target.value); setAdoptErr(null); }}
                      onKeyDown={(e) => { if (e.key === "Enter") void adopt(); }}
                      placeholder="p_xxxxxxxxxxxx.sdex_sk_xxxxxxxxxxxxxxxx"
                      aria-label="Connection code"
                      spellCheck={false}
                      className="h-[34px] min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-app)] px-2.5 font-mono text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none placeholder:text-[var(--text-muted)] focus:border-[color:var(--accent)]"
                    />
                    <button type="button" onClick={() => void adopt()} disabled={adoptBusy || !adoptCode.trim()} className="h-[34px] flex-none rounded-[var(--radius-md)] bg-[var(--fg-1)] px-3 text-[length:var(--text-md)] font-semibold text-[color:var(--bg-0)] hover:bg-white disabled:opacity-40">{adoptBusy ? "Opening..." : "Open project"}</button>
                    <button type="button" onClick={() => { setAdoptOpen(false); setAdoptErr(null); }} className="h-[34px] flex-none rounded-[var(--radius-md)] px-2 text-[length:var(--text-md)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]">Cancel</button>
                  </div>
                )}
                {adoptErr && <p className="mt-2 text-[length:var(--text-sm)] text-[#f2a0a4]">{adoptErr}</p>}
              </div>
            )}
            {q === "" && (
              <div data-testid="how-it-works" className="mb-5 grid gap-2 sm:grid-cols-3">
                {[["1", "Pick a design", "Open one of your projects, or start from any real-product template in Templates."], ["2", "Tap anything to change it", "Click any text, image or button in the preview to edit its words, color and font."], ["3", "Save and export", "Press Save when you like it. Export gives you the finished code."]].map(([n, t, d]) => (
                  <div key={n} className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--bg-raised)] p-3"><span className="flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full bg-[var(--bg-4)] text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-2)]">{n}</span><div><div className="text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{t}</div><div className="mt-0.5 text-[length:var(--text-sm)] leading-snug text-[color:var(--fg-3)]">{d}</div></div></div>
                ))}
              </div>
            )}
          </div>
        ) : tab === "parts" ? (
          <div className="flex min-h-0 flex-1 flex-col border-t border-[color:var(--line-1)]">
            <PartsBrowser onStart={onStart} />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col border-t border-[color:var(--line-1)]">
            <AssetBrowser
              key={tab}
              items={assets}
              kinds={[tabKind]}
              initialKind={tabKind}
              cats={tab === "template" ? catChips(assets.filter((a) => a.kind === "template"), TEMPLATE_CAT_LABELS) : undefined}
              variant="page"
              renderThumb={(it) => thumbs.get(it.id)}
              onPick={(it) => it.pick?.(it)}
              pill={downloadMode && tab === "template" ? "Download" : undefined}
              searchPlaceholder={`Search ${(TABS.find((t) => t.id === tab)?.label ?? "").toLowerCase()}`}
              emptyTitle="Nothing matches"
              emptyBody="Try another word, or clear the search to see them all."
            />
          </div>
        )}
      </div>
    </div>
  );
}
