"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ForgeNode, ForgeProject } from "@/lib/ast/types";
import { uid } from "@/lib/ast/types";
import { ELEMENTS } from "@/lib/ast/registry";
import { ICONS } from "@/lib/ast/icons";
import { FONTS } from "@/lib/ast/fonts";
import { ELEMENT_GROUPS } from "@/lib/ast/element-styles";
import { Icon } from "./Icon";
import { TEMPLATE_CATALOG } from "@/lib/ast/templates/catalog";
import { loadTemplateBuild } from "@/lib/ast/templates/loaders";
import { PACKS, packNode } from "@/lib/ast/mascotPacks";
import { CHARS2D, charNode } from "@/lib/ast/characters";
import { AgentStatusPill } from "./Transparency";
import { ThemeToggle } from "./ThemeToggle";
import { AssetBrowser } from "./AssetBrowser";
import { catChips, TEMPLATE_CAT_LABELS, type AssetItem, type AssetKind } from "@/lib/assets/catalog";
import { PIECE_COUNT } from "@/lib/ast/pieces";
import { PartsBrowser } from "./PartsBrowser";
import { Slot } from "../shell/Slot";
import { readProfile } from "@/lib/profile";
import { Fit, Frame, Lazy, TemplateThumb, TemplateTile } from "./home/frames";
import { Hero, spreadTemplates, type HeroVariant } from "./home/Hero";

export { Lazy, Frame, TemplateThumb } from "./home/frames";

export type StartItem =
  | { kind: "template"; name: string; node: ForgeNode }
  | { kind: "piece"; name: string; node: ForgeNode }
  | { kind: "font"; name: string; stack: string };

type Kind = "project" | "parts" | "template" | "mascot" | "element" | "icon" | "font";
/** The four doors on the home. Characters, UI elements, icons and fonts share one Library tab. */
type Tab = "project" | "parts" | "template" | "library";
type Card = { key: string; kind: Kind; title: string; sub: string; action: string; thumb: React.ReactNode; run: () => void; cat?: string; hasBody?: boolean };
const KIND_LABEL: Record<Kind, string> = { project: "Project", parts: "Part", template: "Template", mascot: "Mascot", element: "UI element", icon: "Icon", font: "Font" };

const TAB_TITLE: Record<Tab, string> = { project: "Projects", parts: `${PIECE_COUNT.toLocaleString()} parts`, template: "Templates", library: "Library" };
const TAB_BLURB: Record<Tab, string> = {
  project: "Everything you make stays on this machine.",
  parts: "Cut from real product interfaces. Open a kind, click a piece, and it starts a project with that piece on the canvas.",
  template: "Ready-made product interfaces. Pick one to begin a new project.",
  library: "Characters, UI elements, icons and fonts, all ready to start a project with.",
};
const T_H = 176;

/**
 * The one-line section head every catalogue tab wears, so the content starts in the same place.
 */
function SectionHead({ title, blurb, right }: { title: string; blurb: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-6 pb-5 pt-8 lg:px-10">
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--fg-1)]">{title}</h1>
        <p className="mt-1.5 max-w-[720px] text-[13px] leading-[1.55] text-[var(--fg-3)]">{blurb}</p>
      </div>
      {right}
    </div>
  );
}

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

/** One template, as a card that fills its column. */
function TemplateCard({ id, name, categoryLabel, onPick, ratio = 0.64 }: { id: string; name: string; categoryLabel: string; onPick: () => void; ratio?: number }) {
  return (
    <button type="button" onClick={onPick} data-testid="template-card" className="group min-w-0 text-left">
      <span className="block overflow-hidden rounded-[12px] border border-[var(--line-1)] bg-[var(--bg-2)] shadow-[0_1px_0_rgba(255,255,255,.04)_inset,0_10px_26px_-14px_rgba(0,0,0,.9)] transition-[transform,border-color,box-shadow] duration-150 group-hover:-translate-y-[2px] group-hover:border-[color:var(--line-3)] group-hover:shadow-[0_1px_0_rgba(255,255,255,.06)_inset,0_18px_36px_-16px_rgba(0,0,0,1)]">
        <TemplateTile id={id} ratio={ratio} />
      </span>
      <span className="mt-2.5 block truncate text-[13.5px] font-medium text-[var(--fg-1)]">{name}</span>
      <span className="mt-0.5 block truncate text-[11.5px] text-[var(--fg-4)]">{categoryLabel}</span>
    </button>
  );
}

export function HomeScreen({ projects, onOpen, onStart, onGuide, initialTab, onDeleteMany, onAdopt, downloadMode, onDownloadTemplate, onExitDownload, firstRun, onTemplates, onImport, onBlank }: { onDeleteMany?: (ids: string[]) => void; initialTab?: Kind; projects: ForgeProject[]; onOpen: (id: string) => void; onStart: (item: StartItem) => void; onGuide: () => void; onPricing?: () => void; onAdopt?: (code: string) => Promise<string | null>; downloadMode?: boolean; onDownloadTemplate?: (item: { kind: "template"; name: string; node: ForgeNode }) => void; onExitDownload?: () => void; firstRun?: boolean; onTemplates?: () => void; onImport?: () => void; onBlank?: () => void }) {
  // A first run opens on the parts, not on an empty project list: the 4,119 pieces are the only
  // thing here that is ready to use before the person has made anything.
  const [tab, setTab] = useState<Tab>(() => {
    const asked = initialTab as Tab | "mascot" | "element" | "icon" | "font" | undefined;
    if (asked === "mascot" || asked === "element" || asked === "icon" || asked === "font") return "library";
    return asked ?? (firstRun ? "parts" : "project");
  });
  const [q, setQ] = useState("");
  const [nar, setNar] = useState(false);
  useEffect(() => { const r = () => setNar(window.innerWidth < 900); r(); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }, []);
  // Which hero is drawn. The shipped one is `fan`; `?hero=stage` or `?hero=wall` swaps it for a render.
  const [hero, setHero] = useState<HeroVariant>("fan");
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("hero");
    if (asked === "stage" || asked === "wall" || asked === "fan") setHero(asked);
  }, []);
  const [who] = useState(() => (typeof window === "undefined" ? "" : readProfile()?.name ?? ""));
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
      by.project.push({ key: "p" + p.id, kind: "project", title: p.name, sub: "Open and keep editing", action: "Open", hasBody: (p.ast?.children?.length ?? 0) > 0,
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
  // Templates keep their own gallery; every other catalogue tab is the Library.
  const tabKind: AssetKind = tab === "template" ? "template" : "character";

  const needle = q.trim().toLowerCase();
  const feed = useMemo(() => {
    const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
    const nn = norm(needle);
    const match = (c: Card) => !needle || (c.title + " " + c.sub + " " + KIND_LABEL[c.kind]).toLowerCase().includes(needle) || norm(c.title + " " + c.sub).includes(nn);
    let list = cards.project.filter(match);
    if (needle) {
      const rank = (c: Card) => { const t = norm(c.title); return t === nn ? 0 : t.startsWith(nn + " ") ? 1 : t.startsWith(nn) ? 2 : t.includes(nn) ? 3 : 4; };
      list = list.map((c, i) => ({ c, i, r: rank(c) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.c);
    }
    return list;
  }, [cards, needle]);

  const counts = {
    project: projects.length,
    parts: PIECE_COUNT,
    template: TEMPLATE_CATALOG.length,
    library: cards.mascot.length + cards.element.length + cards.icon.length + cards.font.length,
  };
  const TABS: { id: Tab; label: string; count: number }[] = [
    { id: "project", label: "Projects", count: counts.project },
    { id: "parts", label: "Parts", count: counts.parts },
    { id: "template", label: "Templates", count: counts.template },
    { id: "library", label: "Library", count: counts.library },
  ];

  /* The four sections, as one segmented row. On a desktop window this lives in the title bar, so
     the home has a single line of chrome above the work instead of two. */
  const tabNav = (
    <nav aria-label="Sections" className="flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {TABS.map((t) => {
        const active = tab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={active ? "page" : undefined}
            data-testid={`home-tab-${t.id}`}
            className={`flex h-[30px] flex-none items-center gap-2 rounded-[8px] px-2.5 text-[13px] font-medium transition-colors duration-[var(--motion-hover)] ${active ? "bg-white/[0.075] text-[var(--fg-1)] shadow-[inset_0_1px_0_rgba(255,255,255,.07)]" : "text-[var(--fg-2)] hover:bg-white/[0.04] hover:text-[var(--fg-1)]"}`}
          >
            {t.label}
            <span className={`text-[11.5px] tabular-nums ${active ? "text-[var(--fg-2)]" : "text-[var(--fg-4)]"}`}>{t.count.toLocaleString()}</span>
          </button>
        );
      })}
    </nav>
  );

  const barActions = (
    <div className="flex flex-none items-center gap-1.5">
      {onTemplates && (
        <button type="button" data-testid="home-templates" onClick={onTemplates} title="Ready-made templates: download one, or start a project from one"
          className="flex h-[30px] items-center gap-1.5 rounded-[8px] border border-[var(--line-2)] bg-white/[0.03] px-2.5 text-[12.5px] text-[var(--fg-2)] transition-colors hover:border-[color:var(--line-3)] hover:bg-white/[0.06] hover:text-[var(--fg-1)]">
          <Icon name="down" size={13} />
          {nar ? null : "Download templates"}
        </button>
      )}
      {onImport && (
        <button type="button" data-testid="home-add-own" onClick={onImport} title="Bring in your own project: a folder, a repository, or a template file you downloaded"
          className="flex h-[30px] items-center gap-1.5 rounded-[8px] border border-[var(--line-2)] bg-white/[0.03] px-2.5 text-[12.5px] text-[var(--fg-2)] transition-colors hover:border-[color:var(--line-3)] hover:bg-white/[0.06] hover:text-[var(--fg-1)]">
          <Icon name="plus" size={13} />
          {nar ? null : "Add your own"}
        </button>
      )}
      {!nar && <ThemeToggle />}
      {!nar && <AgentStatusPill onOpen={onGuide} />}
      <DesktopWindowButtons />
    </div>
  );

  const adoptForm = (compact?: boolean) => (
    <div className={compact ? "mx-auto mt-4 flex w-full max-w-[460px] flex-col gap-2 text-left" : "mt-2.5 flex flex-wrap items-center gap-2"}>
      <div className="flex items-center gap-2">
        <input
          value={adoptCode}
          onChange={(e) => { setAdoptCode(e.target.value); setAdoptErr(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") void adopt(); }}
          placeholder="p_xxxxxxxxxxxx.sdex_sk_xxxxxxxxxxxxxxxx"
          aria-label="Connection code"
          spellCheck={false}
          className="h-[36px] min-w-0 flex-1 rounded-[9px] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2.5 font-mono text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none placeholder:text-[color:var(--fg-4)] focus:border-[color:var(--accent-line)]"
        />
        <button type="button" onClick={() => void adopt()} disabled={adoptBusy || !adoptCode.trim()} className="h-[36px] flex-none rounded-[9px] bg-[var(--fg-1)] px-3.5 text-[12.5px] font-semibold text-[#0a0c10] hover:bg-white disabled:opacity-40">{adoptBusy ? "Opening..." : "Open project"}</button>
        <button type="button" onClick={() => { setAdoptOpen(false); setAdoptErr(null); }} className="h-[36px] flex-none rounded-[9px] px-2 text-[12.5px] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]">Cancel</button>
      </div>
      {adoptErr && <p className="text-[12.5px] text-[#f2a0a4]">{adoptErr}</p>}
    </div>
  );

  const adoptLink = onAdopt ? (
    <div data-testid="adopt-agent-project">
      {!adoptOpen ? (
        <button type="button" onClick={() => { setAdoptOpen(true); setAdoptErr(null); }} className="text-[12.5px] text-[var(--fg-4)] underline-offset-[3px] transition-colors hover:text-[var(--fg-2)] hover:underline">
          Have a connection code from an agent?
        </button>
      ) : (
        <div className="w-full max-w-[520px]">{adoptForm()}</div>
      )}
    </div>
  ) : null;

  const renderCard = (c: Card) => {
    const id = c.key.slice(1);
    const checked = sel.includes(id);
    return (
      <div key={c.key} role="button" tabIndex={0} data-testid={c.kind === "project" ? "proj-card" : undefined}
        onClick={() => { if (c.kind === "project") { if (pressRef.current.fired) { pressRef.current.fired = false; return; } if (selecting) { toggle(id); return; } } c.run(); }}
        onPointerDown={() => { if (c.kind !== "project") return; pressRef.current.fired = false; window.clearTimeout(pressRef.current.t); pressRef.current.t = window.setTimeout(() => { pressRef.current.fired = true; toggle(id); }, 480); }}
        onPointerUp={() => window.clearTimeout(pressRef.current.t)} onPointerLeave={() => window.clearTimeout(pressRef.current.t)} onPointerCancel={() => window.clearTimeout(pressRef.current.t)}
        onContextMenu={(e) => { if (c.kind === "project") e.preventDefault(); }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.run(); } }}
        className="group relative cursor-pointer select-none text-left outline-none focus-visible:ring-1 focus-visible:ring-[var(--fg-4)]">
        {c.kind === "project" && (
          <button type="button" aria-label="Select project" data-testid="proj-check" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); toggle(id); }}
            className={`absolute left-2.5 top-2.5 z-10 flex h-[22px] w-[22px] items-center justify-center rounded-full border text-[11px] transition ${checked ? "border-[color:var(--accent)] bg-[var(--accent)] text-[#0a0c10] opacity-100" : `border-white/40 bg-black/50 text-transparent backdrop-blur ${selecting ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}`}>✓</button>
        )}
        <div className={`relative overflow-hidden rounded-[12px] border bg-[var(--bg-2)] shadow-[0_1px_0_rgba(255,255,255,.04)_inset,0_10px_26px_-14px_rgba(0,0,0,.9)] transition-[transform,border-color] duration-150 group-hover:-translate-y-[2px] group-hover:border-[color:var(--line-3)] ${checked ? "border-[color:var(--accent)]" : "border-[var(--line-1)]"}`}>
          <div className="pointer-events-none">{c.thumb}</div>
          {c.kind === "project" && !c.hasBody && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[linear-gradient(180deg,rgba(255,255,255,.03),transparent)] text-[var(--fg-4)]">
              <Icon name="page" size={20} />
              <span className="text-[11.5px]">Empty page</span>
            </div>
          )}
        </div>
        <div className="mt-2.5 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[13.5px] font-medium text-[var(--fg-1)]">{c.title}</div>
            <div className="mt-0.5 truncate text-[11.5px] text-[var(--fg-4)]">{c.kind === "project" ? c.sub : `${KIND_LABEL[c.kind]} · ${c.sub}`}</div>
          </div>
          <span className="mt-0.5 flex-none rounded-full border border-[color:var(--line-2)] px-2 py-[2px] text-[11px] text-[var(--fg-2)] opacity-0 transition group-hover:opacity-100">{c.action}</span>
        </div>
      </div>
    );
  };

  const heroPicks = useMemo(() => spreadTemplates(TEMPLATE_CATALOG, 6), []);

  const templateStrip = (title: string, blurb: string, n: number) => (
    <section className="mx-auto w-full max-w-[1400px] px-6 pb-2 pt-9 lg:px-10">
      <div className="flex items-end justify-between gap-4 pb-4">
        <div className="min-w-0">
          <h2 className="text-[19px] font-semibold leading-tight tracking-[-0.02em] text-[var(--fg-1)]">{title}</h2>
          <p className="mt-1 text-[12.5px] text-[var(--fg-3)]">{blurb}</p>
        </div>
        <button type="button" onClick={() => setTab("template")} className="flex flex-none items-center gap-1 text-[12.5px] text-[var(--fg-2)] transition-colors hover:text-[var(--fg-1)]">
          See all {TEMPLATE_CATALOG.length}
          <Icon name="chevron" size={13} />
        </button>
      </div>
      <div className={`grid gap-4 ${n >= 6 ? "grid-cols-2 lg:grid-cols-6" : "grid-cols-2 lg:grid-cols-5"}`}>
        {heroPicks.slice(0, n).map((t) => (
          <TemplateCard key={t.id} id={t.id} name={t.name} categoryLabel={t.categoryLabel}
            onPick={() => { void loadTemplateBuild(t.id).then((b) => { if (b) onStart({ kind: "template", name: t.name, node: b() }); }); }} />
        ))}
      </div>
    </section>
  );

  return (
    <div className="home-v2 fixed inset-y-0 left-0 right-0 z-[60] flex flex-col bg-[var(--bg-0)] text-[color:var(--fg-1)]" data-testid="home" data-hero={hero}>
      {/* One line of chrome. The sections live in the window bar on a desktop window; on a narrow
          one they wrap under it, because there is no room beside the brand. */}
      {nar ? (
        <div className="flex h-[52px] flex-none items-center gap-2 border-b border-[var(--line-1)] px-3">
          <div className="min-w-0 flex-1">{tabNav}</div>
          <div className="ml-auto flex flex-none items-center gap-1">{barActions}</div>
        </div>
      ) : (
        <Slot id="frame-tabs" fallback={(k) => <div className="flex h-[52px] flex-none items-center border-b border-[var(--line-1)] px-3">{k}</div>}>
          <div className="flex min-w-0 items-center gap-2">
            {tabNav}
            <div className="ml-1 flex items-center">{barActions}</div>
          </div>
        </Slot>
      )}
      {selecting && tab === "project" && (
        <div data-testid="sel-bar" className="flex flex-none items-center gap-3 border-b border-[color:var(--line-1)] bg-[var(--bg-2)] px-6 py-2 text-[12.5px] lg:px-10">
          <span className="font-medium">{sel.length} selected</span>
          <button type="button" onClick={() => setSel(projects.map((p) => p.id))} className="text-[color:var(--fg-2)] underline-offset-2 hover:underline">Select all</button>
          <button type="button" onClick={() => setSel([])} className="text-[color:var(--fg-2)] underline-offset-2 hover:underline">Cancel</button>
          <button type="button" data-testid="sel-delete" aria-label="Delete selected" onClick={() => { if (window.confirm(`Move ${sel.length} project${sel.length === 1 ? "" : "s"} to Trash? You can restore from the Trash in the menu.`)) { onDeleteMany?.(sel); setSel([]); } }} className="ml-auto flex h-[30px] items-center gap-1.5 rounded-[8px] bg-[var(--danger)] px-3 text-[12.5px] font-semibold text-white hover:brightness-110">✕ Delete</button>
        </div>
      )}
      <div key={tab} className="flex min-h-0 flex-1 flex-col">
        {tab === "project" ? (
          projects.length === 0 && !q.trim() ? (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Hero
                variant={hero}
                templates={TEMPLATE_CATALOG}
                stats={{ templates: TEMPLATE_CATALOG.length, parts: PIECE_COUNT, characters: cards.mascot.length }}
                onTemplates={() => setTab("template")}
                onParts={() => setTab("parts")}
                onBlank={onBlank}
                onImport={onImport}
                onDownload={onTemplates}
                adopt={adoptLink}
              />
              {templateStrip("Start from a template", "Real product interfaces. Open one and change anything in it.", 6)}
              <div className="mx-auto w-full max-w-[1400px] px-6 pb-10 pt-8 lg:px-10">
                <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line-1)] pt-6 text-[12.5px] text-[var(--fg-3)]">
                  <span><span className="mr-1.5 text-[15px] font-semibold tabular-nums text-[var(--fg-1)]">{PIECE_COUNT.toLocaleString()}</span> parts, cut from the templates</span>
                  <span><span className="mr-1.5 text-[15px] font-semibold tabular-nums text-[var(--fg-1)]">{cards.mascot.length}</span> characters</span>
                  <span><span className="mr-1.5 text-[15px] font-semibold tabular-nums text-[var(--fg-1)]">{cards.icon.length + cards.font.length}</span> icons and fonts</span>
                  <button type="button" onClick={() => setTab("parts")} className="ml-auto flex items-center gap-1 text-[var(--fg-2)] transition-colors hover:text-[var(--fg-1)]">Browse the parts<Icon name="chevron" size={13} /></button>
                </div>
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-[1400px] px-6 lg:px-10">
                <div className="flex flex-wrap items-end justify-between gap-4 pb-6 pt-9">
                  <div className="min-w-0">
                    <h1 className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--fg-1)]">{who ? `Welcome back, ${who}` : "Projects"}</h1>
                    <p className="mt-1.5 text-[13px] text-[var(--fg-3)]">
                      {projects.length} project{projects.length === 1 ? "" : "s"} on this machine. Press and hold one to select several.
                    </p>
                  </div>
                  <div className="flex w-full flex-none items-center gap-2 sm:w-auto">
                    <div className="flex h-[36px] min-w-0 flex-1 items-center gap-2 rounded-[9px] sm:w-[240px] sm:flex-none border border-[var(--line-2)] bg-[var(--bg-2)] px-3 focus-within:border-[color:var(--accent-line)]">
                      <Icon name="search" size={14} className="flex-none text-[color:var(--fg-3)]" />
                      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" aria-label="Search projects" className="w-full bg-transparent text-[13px] text-[color:var(--fg-1)] outline-none placeholder:text-[color:var(--fg-4)]" />
                    </div>
                    {onBlank && (
                      <button type="button" data-testid="home-new-project" onClick={onBlank} className="flex h-[36px] items-center gap-1.5 rounded-[9px] bg-[var(--fg-1)] px-3.5 text-[12.5px] font-semibold text-[#0a0c10] shadow-[0_1px_0_rgba(255,255,255,.6)_inset] hover:bg-white">
                        <Icon name="plus" size={14} />
                        New project
                      </button>
                    )}
                  </div>
                </div>
                {feed.length === 0 ? (
                  <p className="mt-20 text-center text-[13px] text-[color:var(--fg-3)]">Nothing matches &ldquo;{q}&rdquo;. Try a different word.</p>
                ) : (
                  <div className="grid items-start gap-x-5 gap-y-7" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
                    {/* The slot a new project goes in, drawn where the first card will land. */}
                    {!q.trim() && onBlank && (
                      <button type="button" data-testid="grid-new-project" onClick={onBlank}
                        className="group flex min-h-[196px] flex-col items-center justify-center gap-2.5 rounded-[12px] border border-dashed border-[var(--line-2)] text-[var(--fg-3)] transition-colors hover:border-[color:var(--fg-3)] hover:bg-white/[0.025] hover:text-[var(--fg-1)]">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line-2)] bg-white/[0.03] transition-colors group-hover:border-[color:var(--line-3)]"><Icon name="plus" size={15} /></span>
                        <span className="text-[12.5px]">New project</span>
                      </button>
                    )}
                    {feed.map(renderCard)}
                  </div>
                )}
                {onAdopt && (
                  <div data-testid="adopt-agent-project" className="mt-9 flex flex-wrap items-center gap-3 border-t border-[color:var(--line-1)] pt-5">
                    <span className="text-[12.5px] text-[var(--fg-2)]">An agent built a project for you?</span>
                    {!adoptOpen ? (
                      <button type="button" onClick={() => { setAdoptOpen(true); setAdoptErr(null); }} className="text-[12.5px] text-[var(--fg-3)] underline-offset-2 hover:text-[var(--fg-1)] hover:underline">Paste its connection code</button>
                    ) : adoptForm()}
                  </div>
                )}
                {templateStrip("Start from a template", "Real product interfaces. Open one and change anything in it.", 5)}
                <div className="h-10" />
              </div>
            </div>
          )
        ) : tab === "parts" ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <SectionHead title={TAB_TITLE.parts} blurb={TAB_BLURB.parts} />
            <PartsBrowser onStart={onStart} />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <SectionHead title={TAB_TITLE[tab]} blurb={TAB_BLURB[tab]} />
            {downloadMode && tab === "template" && (
              <div data-testid="download-banner" className="mx-6 mb-3 flex flex-wrap items-center gap-3 rounded-[10px] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-3.5 py-2.5 text-[12.5px] text-[color:var(--fg-2)] lg:mx-10">
                <span>Download mode: pick a template and its code saves to your device as a .zip.</span>
                {onExitDownload && <button type="button" data-testid="download-done" onClick={onExitDownload} className="ml-auto h-[26px] flex-none rounded-[7px] border border-[color:var(--line-2)] px-2.5 text-[11.5px] text-[color:var(--fg-2)] hover:bg-[var(--bg-3)]">Done</button>}
              </div>
            )}
            <AssetBrowser
              key={tab}
              items={tab === "library" ? assets.filter((a) => a.kind !== "template") : assets}
              kinds={tab === "library" ? ["character", "element", "icon", "font"] : [tabKind]}
              initialKind={tab === "library" ? "all" : tabKind}
              cats={tab === "template" ? catChips(assets.filter((a) => a.kind === "template"), TEMPLATE_CAT_LABELS) : undefined}
              variant="page"
              gutter="px-6 lg:px-10"
              renderThumb={(it) => thumbs.get(it.id)}
              onPick={(it) => it.pick?.(it)}
              pill={downloadMode && tab === "template" ? "Download" : undefined}
              searchPlaceholder={`Search ${(TAB_TITLE[tab] ?? "").toLowerCase()}`}
              emptyTitle="Nothing matches"
              emptyBody="Try another word, or clear the search to see them all."
            />
          </div>
        )}
      </div>
    </div>
  );
}
