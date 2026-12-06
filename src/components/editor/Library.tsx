"use client";

import { useEffect, useMemo, useState } from "react";
import type { ForgeNode, ForgeProject } from "@/lib/ast/types";
import { uid } from "@/lib/ast/types";
import { ELEMENTS } from "@/lib/ast/registry";
import { ICONS } from "@/lib/ast/icons";
import { FONTS } from "@/lib/ast/fonts";
import { PIECE_COUNT, PIECE_KINDS, loadKind, searchKinds, type PieceVariant } from "@/lib/ast/pieces/index";
import { deletePart, extractProjectParts, loadSavedParts, savePart, savedPartNode, type SavedPart } from "@/lib/ast/pieces/userParts";
import { templateParts } from "@/lib/ast/templates";
import { CATALOG_CATEGORIES, TEMPLATE_CATALOG, type CatalogTemplate } from "@/lib/ast/templates/catalog";
import { loadTemplateBuild } from "@/lib/ast/templates/loaders";
import { ApiConnect } from "./ApiConnect";
import { AgentCrew } from "./AgentCrew";
import { PRESETS } from "@/lib/ast/library";
import { PACKS, PACK_FAMILIES, packNode } from "@/lib/ast/mascotPacks";
import { CHARS2D, CHAR2D_GROUPS, charNode } from "@/lib/ast/characters";
import { PreviewFrame, type PreviewHandlers } from "./Preview";
import { AssetBrowser } from "./AssetBrowser";
import { catChips, TEMPLATE_CAT_LABELS, templateItems } from "@/lib/assets/catalog";

const NOOP: PreviewHandlers = {
  selectedId: null,
  onSelect: () => {},
  onNodeDragStart: () => {},
  onNodeDragOver: () => {},
  onNodeDrop: () => {},
  onDragEnd: () => {},
};

type Section = "all" | "agents" | "fonts" | "icons" | "elements" | "templates" | "mascots";

const SECTIONS: { id: Section; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "fonts", label: "Fonts" },
  { id: "icons", label: "Icons" },
  { id: "elements", label: "Parts" },
  { id: "templates", label: "Templates" },
  { id: "mascots", label: "Characters" },
  { id: "agents", label: "Agents" },
];

function SectionHead({ t, n }: { t: string; n: number }) {
  return <p className="mb-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{t} <span className="text-[var(--text-muted)]">{n}</span></p>;
}

/** Whether the pack is installed, so the pack is where templates come from. Set by the list read. */
let packInstalled = false;

/**
 * One template's AST. The pack answers when it is installed; a checkout without it still has the
 * builders compiled in, which is what the editor used before the pack existed.
 */
async function loadTemplateAst(id: string): Promise<ForgeNode | null> {
  if (packInstalled) {
    try {
      const res = await fetch(`/api/v1/pack/templates?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (res.ok) {
        const body = (await res.json()) as { ast?: ForgeNode | null };
        if (body.ast) return body.ast;
      }
    } catch {
      /* fall through to the compiled builder */
    }
  }
  const build = await loadTemplateBuild(id);
  return build ? build() : null;
}

function TemplateThumb({ id, width, height, scale = 1 }: { id: string; width: number; height: number; scale?: number }) {
  const [node, setNode] = useState<ForgeNode | null>(null);
  useEffect(() => {
    let live = true;
    void loadTemplateAst(id).then((n) => { if (live && n) setNode(n); });
    return () => { live = false; };
  }, [id]);
  if (!node) return <div style={{ width, height: Math.round(height * scale) }} className="bg-[var(--bg-2)]" />;
  return <Frame node={node} width={width} height={height} scale={scale} />;
}

function Frame({ node, width, height, scale = 1 }: { node: ForgeNode; width: number; height: number; scale?: number }) {
  return (
    <div className="pointer-events-none overflow-hidden" style={{ width, height }}>
      <div
        className="pointer-events-none"
        style={{
          width: width / scale,
          height: height / scale,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <PreviewFrame node={node} handlers={NOOP} />
      </div>
    </div>
  );
}

/** A piece at its own width, scaled to fit a 288px tile: the top of the piece, in proportion. */
function PieceThumb({ node }: { node: ForgeNode }) {
  const width = Number.parseFloat(String(node.style.width ?? "")) || 320;
  const scale = Math.min(1, 288 / width);
  return <Frame node={node} width={288} height={120} scale={scale} />;
}

function dragPayload(node: ForgeNode) {
  return {
    draggable: true,
    onDragStart: (event: React.DragEvent<Element>) => {
      event.dataTransfer.effectAllowed = "copy";
      event.dataTransfer.setData("application/x-forge-json", JSON.stringify(node));
    },
  };
}

export function Library({
  project,
  projects,
  onInsert,
  onApplyFont,
  onClose,
  onPreset,
  onPull,
  initialSection,
}: {
  onPreset?: (id: string) => void;
  onPull?: (ast: ForgeNode) => void;
  initialSection?: Section;
  project: ForgeProject;
  projects: ForgeProject[];
  onInsert: (node: ForgeNode, label: string) => void;
  onApplyFont: (stack: string, label: string) => void;
  onClose: () => void;
}) {
  const [section, setSection] = useState<Section>(initialSection ?? "all");
  const [catalog, setCatalog] = useState<CatalogTemplate[]>(TEMPLATE_CATALOG);
  const [openTemplateId, setOpenTemplateId] = useState<string | null>(TEMPLATE_CATALOG[0].id);

  // The pack is the catalogue once it is installed: the tabs read its index, so they fill the moment
  // the install finishes rather than when some extraction has caught up. Until then the compiled list
  // is what there is, which is what a checkout without the pack shows.
  useEffect(() => {
    let live = true;
    const read = async () => {
      try {
        const res = await fetch("/api/v1/pack/templates", { cache: "no-store" });
        if (!res.ok) return;
        const body = (await res.json()) as { installed?: boolean; templates?: { id: string; name: string; category: string; categoryLabel: string; archetype: string }[] };
        if (!live || !body.installed || !body.templates?.length) return;
        packInstalled = true;
        setCatalog(body.templates.map((t) => ({ ...t, blurb: "", src: "" })) as unknown as CatalogTemplate[]);
        setOpenTemplateId((current) => (current && body.templates!.some((t) => t.id === current) ? current : body.templates![0]!.id));
      } catch {
        /* no pack, no change */
      }
    };
    void read();
    const onInstalled = () => void read();
    window.addEventListener("sdex-pack-installed", onInstalled);
    return () => {
      live = false;
      window.removeEventListener("sdex-pack-installed", onInstalled);
    };
  }, []);
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [allQ, setAllQ] = useState("");
  const [packFam, setPackFam] = useState<string>("all");
  const [openKind, setOpenKind] = useState<string | null>(PIECE_KINDS[0]?.id ?? null);
  const [partQuery, setPartQuery] = useState("");
  const [source, setSource] = useState<"templates" | "projects" | "saved">("templates");
  const [openProjectId, setOpenProjectId] = useState<string | null>(null);
  const [savedParts, setSavedParts] = useState<SavedPart[]>([]);
  const [notice, setNotice] = useState<string>("");

  useEffect(() => { setSavedParts(loadSavedParts()); }, []);

  const openProject = useMemo(() => projects.find((entry) => entry.id === openProjectId) ?? null, [projects, openProjectId]);
  const projectParts = useMemo(() => (openProject ? extractProjectParts(openProject) : []), [openProject]);
  const savedByKind = useMemo(() => {
    const groups = new Map<string, { kindName: string; parts: SavedPart[] }>();
    for (const part of savedParts) {
      const group = groups.get(part.kindId) ?? { kindName: part.kindName, parts: [] };
      group.parts.push(part);
      groups.set(part.kindId, group);
    }
    return [...groups.entries()];
  }, [savedParts]);

  const visibleKinds = useMemo(() => searchKinds(partQuery), [partQuery]);
  const [loadedVariants, setLoadedVariants] = useState<Record<string, PieceVariant[]>>({});
  useEffect(() => {
    if (section !== "elements" || source !== "templates" || !openKind || loadedVariants[openKind]) return;
    let live = true;
    void loadKind(openKind).then((kind) => { if (live) setLoadedVariants((current) => ({ ...current, [kind.id]: kind.variants })); });
    return () => { live = false; };
  }, [section, source, openKind, loadedVariants]);

  const visibleTemplates = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, "");
    const nn = norm(needle);
    const rank = (name: string) => { const m = norm(name); return !nn ? 3 : m === nn ? 0 : m.startsWith(nn) && m.length - nn.length <= 1 ? 1 : m.startsWith(nn) ? 2 : 3; };
    return catalog.filter((template) => {
      const inCategory = category === "all" || template.category === category;
      const matches = !needle || `${template.name} ${template.blurb}`.toLowerCase().includes(needle) || norm(template.name).includes(nn);
      return inCategory && matches;
    }).map((t, i) => ({ t, i, r: rank(t.name) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.t).slice(0, 60);
  }, [category, query, catalog]);

  const openTemplate: CatalogTemplate | null =
    catalog.find((t) => t.id === openTemplateId) ?? null;
  const [templateRoot, setTemplateRoot] = useState<ForgeNode | null>(null);
  useEffect(() => {
    let live = true;
    setTemplateRoot(null);
    if (openTemplate) void loadTemplateAst(openTemplate.id).then((n) => { if (live && n) setTemplateRoot(n); });
    return () => { live = false; };
  }, [openTemplate]);
  const parts = useMemo(() => (templateRoot ? templateParts(templateRoot) : []), [templateRoot]);

  const iconNode = (name: string): ForgeNode => {
    const def = ELEMENTS.Icon;
    return {
      id: uid("icon"),
      type: "Icon",
      name: `${name} icon`,
      props: { ...(def.defaults.props ?? {}), name },
      style: { ...(def.defaults.style ?? {}) },
      children: [],
    };
  };

  return (
    <aside aria-label="Library" className="fixed bottom-11 left-[var(--rail-w)] top-[72px] z-30 flex w-[672px] flex-col border-r border-[color:var(--line-2)] bg-[var(--bg-2)] shadow-[24px_0_60px_rgba(0,0,0,0.55)]">
      <div className="flex h-9 flex-none items-center gap-3 border-b border-[color:var(--line-2)] bg-[var(--bg-1)] px-3" data-testid="panel-header">
        {/* The header names the destination that opened this panel, so Characters does not read Library. */}
        <span className="forge-label">{initialSection === "mascots" ? "Characters" : "Library"}</span>
        <div className="flex gap-px rounded-[var(--radius-sm)] bg-[var(--bg-raised)] p-0.5">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={`h-[24px] rounded-[var(--radius-sm)] px-2.5 text-[length:var(--text-sm)] ${
                section === item.id
                  ? "bg-[var(--bg-4)] text-[color:var(--fg-1)]"
                  : "text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-[length:var(--text-xs)] text-[color:var(--fg-3)]">into {project.name}</span>
        <button
          onClick={onClose}
          aria-label="Close library"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
        >
          ✕
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        {section === "all" && (
          <div className="flex flex-col gap-4" data-testid="lib-all">
            <input
              value={allQ}
              onChange={(e) => setAllQ(e.target.value)}
              placeholder="Search every ready piece: sections, elements, characters, icons, templates, fonts"
              className="h-[34px] w-full rounded-[var(--radius-md)] border border-[color:var(--bg-3)] bg-[var(--bg-2)] px-3 text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none placeholder:text-[var(--text-muted)] focus:border-[color:var(--line-3)]"
            />
            <p className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">One place for everything ready-made. Select where you want it on the page, then click a piece. Page sections always land on the page itself, right after the section you are in.</p>
            {(() => {
              const q = allQ.trim().toLowerCase();
              const has = (t: string) => !q || t.toLowerCase().includes(q);
              const chip = "rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] bg-[var(--bg-2)] px-2.5 py-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-3)] hover:text-white";
              const secs = PRESETS.filter((x) => x.group === "Page sections" && has(x.label));
              const basics = PRESETS.filter((x) => x.group !== "Page sections" && has(x.label + " " + x.group));
              const chars = PACKS.filter((pk) => has(pk.name + " " + pk.kind + " character mascot"));
              const icons = ICONS.filter((i) => has(i.label + " icon"));
              const tpls = catalog.filter((t) => has(t.name + " " + t.category + " template"));
              const fonts = FONTS.filter((f) => has(f.label + " font"));
              return (
                <>
                  {secs.length > 0 && <div><SectionHead t="Page sections" n={secs.length} /><div className="flex flex-wrap gap-1.5">{secs.map((x) => <button type="button" key={x.id} className={chip} onClick={() => onPreset ? onPreset(x.id) : undefined}>{x.label}</button>)}</div></div>}
                  {basics.length > 0 && <div><SectionHead t="Elements" n={basics.length} /><div className="flex flex-wrap gap-1.5">{basics.map((x) => <button type="button" key={x.id} className={chip} onClick={() => onPreset ? onPreset(x.id) : undefined}>{x.label}</button>)}</div></div>}
                  {chars.length > 0 && <div><SectionHead t="Characters (outfit and animation included)" n={chars.length} /><div className="grid grid-cols-6 gap-1.5">{chars.map((pk) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <button type="button" key={pk.id} title={pk.name} {...dragPayload(packNode(pk))} onClick={() => onInsert(packNode(pk), pk.name)} className="overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-raised)] hover:border-[color:var(--line-3)]"><img loading="lazy" decoding="async" src={`/mascots/${pk.id}.png`} alt={pk.name} draggable={false} className="forge-keep block h-[78px] w-full object-contain" /></button>))}</div></div>}
                  {icons.length > 0 && <div><SectionHead t="Icons" n={icons.length} /><div className="grid grid-cols-10 gap-1.5">{icons.map((icon) => (
                    <button type="button" key={icon.id} title={icon.label} {...dragPayload(iconNode(icon.id))} onClick={() => onInsert(iconNode(icon.id), icon.label)} className="flex h-[38px] items-center justify-center rounded-[var(--radius-sm)] bg-[var(--bg-raised)] text-[color:var(--fg-2)] hover:border-[color:var(--line-3)] hover:text-white"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: icon.inner }} /></button>))}</div></div>}
                  {tpls.length > 0 && <div><SectionHead t="Templates (open the Templates tab to insert)" n={tpls.length} /><div className="flex flex-wrap gap-1.5">{tpls.map((t) => <button type="button" key={t.id} className={chip} onClick={() => { setSection("templates"); setOpenTemplateId(t.id); }}>{t.name}</button>)}</div></div>}
                  {fonts.length > 0 && <div><SectionHead t="Fonts (open the Fonts tab to apply)" n={fonts.length} /><div className="flex flex-wrap gap-1.5">{fonts.map((f) => <button type="button" key={f.id} style={{ fontFamily: f.stack }} className={chip} onClick={() => onApplyFont(f.stack, f.label)}>{f.label}</button>)}</div></div>}
                  {!q && <button type="button" className={chip} onClick={() => setSection("agents")}>Connect an agent (ChatGPT, Claude, MCP, API key)</button>}
                  {!secs.length && !basics.length && !chars.length && !icons.length && !tpls.length && !fonts.length && <p className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Nothing matches &ldquo;{allQ}&rdquo;.</p>}
                </>
              );
            })()}
          </div>
        )}

        {section === "agents" && (
          <div className="flex flex-col gap-3" data-testid="lib-agents">
            <p className="text-[length:var(--text-sm)] leading-[1.6] text-[color:var(--fg-2)]">Agents now have their own full-screen workspace: connect ChatGPT, Claude or any agent, pick its mascot and see its connection.</p>
            <button type="button" onClick={() => window.dispatchEvent(new Event("forge-open-agents"))} className="h-[36px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--fg-1)] text-[length:var(--text-md)] font-semibold text-[color:var(--bg-0)] hover:bg-white">Open Agents</button>
          </div>
        )}

        {section === "fonts" && (
          <div>
            <p className="mb-2 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
              Pick a typeface by eye. It applies to the selected element, or to the whole page when nothing is selected.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {FONTS.map((font) => (
                <button
                  key={font.id}
                  onClick={() => onApplyFont(font.stack, font.label)}
                  className="group flex h-[104px] flex-col items-start justify-between rounded-[var(--radius-md)] bg-[var(--bg-raised)] p-3 text-left hover:bg-[var(--bg-hover)] hover:bg-[var(--bg-3)]"
                >
                  <span className="flex items-baseline gap-2">
                    <span style={{ fontFamily: font.stack }} className="text-[26px] leading-none text-[color:var(--fg-1)]">
                      Ag
                    </span>
                    <span style={{ fontFamily: font.stack }} className="text-[length:var(--text-md)] text-[color:var(--fg-3)]">
                      Aa Bb Cc 123
                    </span>
                  </span>
                  <span className="w-full">
                    <span style={{ fontFamily: font.stack }} className="block truncate text-[length:var(--text-sm)] text-[color:var(--fg-2)]">
                      The quick brown fox
                    </span>
                    <span className="mt-1 flex items-center justify-between text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
                      <span>
                        {font.label} · {font.note}
                      </span>
                      <span className="opacity-0 transition group-hover:opacity-100">Apply</span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {section === "mascots" && (
          <div>
            <p className="mb-2 text-[length:var(--text-xs)] leading-[1.5] text-[color:var(--fg-3)]">
              Each mascot is 3D, drag-to-rotate, and comes with its outfit and animation built in. Select any element on your page (or a template) and click a character to add it right there, or drag it onto the page. Then edit it in the Character tab.
            </p>
            <div className="mb-4">
              <p className="mb-1 text-[length:var(--text-sm)] font-medium text-[color:var(--fg-1)]">Character set (static and animated)</p>
              <p className="mb-2 text-[length:var(--text-xs)] leading-[1.5] text-[color:var(--fg-3)]">Click to drop the animated version, or drag it onto the page. Use the PNG button for a still image. Credits are shown under each name.</p>
              {CHAR2D_GROUPS.map((g) => (
                <div key={g} className="mb-3">
                  <p className="mb-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{g}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {CHARS2D.filter((c) => c.group === g).map((c) => (
                      <div key={c.id} className="overflow-hidden rounded-[var(--radius-md)] bg-[var(--bg-raised)]">
                        <button type="button" {...dragPayload(charNode(c))} onClick={() => onInsert(charNode(c), c.name)} title={c.credit} className="block w-full hover:bg-[var(--bg-3)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img loading="lazy" decoding="async" src={c.animated ? `/characters/${c.id}.svg` : `/characters/${c.id}.png`} alt={c.name} draggable={false} className="forge-keep block h-[110px] w-full object-contain bg-[var(--bg-raised)]" />
                        </button>
                        <div className="flex items-center justify-between px-2 pt-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)]"><span>{c.name}</span>{c.animated && <button type="button" onClick={() => onInsert(charNode(c, false), c.name + " (static)")} className="rounded border border-[color:var(--line-2)] px-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)] hover:text-white">PNG</button>}</div>
                        <p className="px-2 pb-1.5 text-[length:var(--text-xs)] leading-[1.35] text-[var(--text-muted)]">{c.credit}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="mb-1 text-[length:var(--text-sm)] font-medium text-[color:var(--fg-1)]">3D mascots</p>
            <div className="mb-2 flex flex-wrap gap-1">
              {[{ id: "all", label: "All" }, ...PACK_FAMILIES].map((f) => (
                <button type="button" key={f.id} onClick={() => setPackFam(f.id)} className={`rounded-full border px-2 py-[3px] text-[length:var(--text-xs)] ${packFam === f.id ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-2)]" : "border-[color:var(--bg-4)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]"}`}>{f.label}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PACKS.filter((pk) => packFam === "all" || pk.kind === packFam).map((pk) => (
                <button type="button" key={pk.id} {...dragPayload(packNode(pk))} onClick={() => onInsert(packNode(pk), pk.name)} className="group overflow-hidden rounded-[var(--radius-md)] bg-[var(--bg-raised)] text-left hover:bg-[var(--bg-hover)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img loading="lazy" decoding="async" src={`/mascots/${pk.id}.png`} alt={pk.name} draggable={false} className="forge-keep block h-[150px] w-full object-contain bg-[var(--bg-raised)]" />
                  <span className="flex items-center justify-between px-2 py-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)]"><span>{pk.name}</span><span className="text-[length:var(--text-xs)] text-[color:var(--fg-3)] opacity-0 group-hover:opacity-100">{pk.props.anim}</span></span>
                </button>
              ))}
            </div>
          </div>
        )}

        {section === "icons" && (
          <div>
            <p className="mb-2 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
              Stroke icons, drawn at any size. Click one to drop it into the selected container, or drag it onto the canvas.
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {ICONS.map((icon) => (
                <button
                  key={icon.id}
                  title={icon.label}
                  {...dragPayload(iconNode(icon.id))}
                  onClick={() => onInsert(iconNode(icon.id), icon.label)}
                  className="flex h-[76px] flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--bg-raised)] text-[color:var(--fg-2)] hover:bg-[var(--bg-hover)] hover:bg-[var(--bg-3)] hover:text-[color:var(--fg-1)]"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    dangerouslySetInnerHTML={{ __html: icon.inner }}
                  />
                  <span className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{icon.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {section === "elements" && (
          <div className="flex flex-col gap-3">
            <div className="flex gap-1.5">
              {([["templates", "Templates"], ["projects", "Your projects"], ["saved", savedParts.length ? `Saved ${savedParts.length}` : "Saved"]] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setSource(id)}
                  className={`h-[26px] rounded-[var(--radius-sm)] px-2.5 text-[length:var(--text-xs)] ${source === id ? "bg-[var(--fg-1)] font-semibold text-[color:var(--bg-0)]" : "bg-[var(--bg-raised)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {source === "templates" && (
              <>
                <p className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
                  {PIECE_COUNT} pieces in {PIECE_KINDS.length} kinds, each cut out of a real template. Open a kind, then click a piece to insert it or drag it onto the canvas.
                </p>
                <input
                  value={partQuery}
                  onChange={(event) => setPartQuery(event.target.value)}
                  placeholder="Search pieces, brands or templates"
                  className="h-[30px] w-full rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-0)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-1)] placeholder:text-[color:var(--text-muted)] focus:border-[color:var(--fg-3)] focus:outline-none"
                />
                <div className="flex flex-col gap-1.5">
                  {visibleKinds.map((kind) => {
                    const open = openKind === kind.id;
                    return (
                      <div key={kind.id} className="overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)]">
                        <button onClick={() => setOpenKind(open ? null : kind.id)} aria-expanded={open} className="flex w-full items-center gap-2 px-2.5 py-2 text-left hover:bg-[var(--bg-3)]">
                          <span className="text-[length:var(--text-sm)] text-[color:var(--fg-1)]">{kind.name}</span>
                          <span className="text-[length:var(--text-xs)] text-[color:var(--text-muted)]">{kind.count}</span>
                          <span className="ml-auto text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{open ? "Hide" : "Show"}</span>
                        </button>
                        {open && (
                          <div className="border-t border-[color:var(--line-1)] px-2 pb-2 pt-2">
                            <p className="mb-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{kind.blurb}</p>
                            <div className="grid grid-cols-2 gap-1.5">
                              {(loadedVariants[kind.id] ?? []).map((variant) => {
                                const node = variant.build();
                                return (
                                  <button key={variant.id} {...dragPayload(node)} onClick={() => onInsert(node, variant.name)} className="group flex flex-col overflow-hidden rounded-[var(--radius-sm)] bg-[var(--bg-raised)] text-left hover:bg-[var(--bg-3)]">
                                    <span className="flex w-full items-start justify-center overflow-hidden bg-[var(--bg-0)]"><PieceThumb node={node} /></span>
                                    <span className="flex items-center justify-between px-1.5 py-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
                                      <span className="truncate">{variant.name}</span>
                                      <span className="opacity-0 transition group-hover:opacity-100">Add</span>
                                    </span>
                                  </button>
                                );
                              })}
                              {!loadedVariants[kind.id] && (
                                <p className="col-span-2 py-3 text-center text-[length:var(--text-xs)] text-[color:var(--text-muted)]">Loading {kind.count} pieces…</p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {visibleKinds.length === 0 && (
                    <p className="rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-3 py-4 text-center text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
                      No piece matches “{partQuery}”. Try a word like chat, table or pricing.
                    </p>
                  )}
                </div>
              </>
            )}

            {source === "projects" && (
              <>
                <p className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
                  Cut parts out of your own projects, imported ones included. Nothing is uploaded: the walk runs here, in this browser.
                </p>
                <div className="flex flex-col gap-1">
                  {projects.map((entry) => (
                    <button
                      key={entry.id}
                      onClick={() => { setOpenProjectId(entry.id); setNotice(""); }}
                      className={`flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[length:var(--text-sm)] ${openProjectId === entry.id ? "bg-[var(--bg-3)] text-[color:var(--fg-1)]" : "text-[color:var(--fg-2)] hover:bg-[var(--bg-3)]"}`}
                    >
                      <span className="truncate">{entry.name}</span>
                    </button>
                  ))}
                </div>
                {openProject && (
                  <p className="text-[length:var(--text-xs)] text-[color:var(--text-muted)]">
                    {projectParts.reduce((total, entry) => total + entry.pieces.length, 0)} parts in {projectParts.length} kinds · {projectParts[0]?.scanned ?? 0} nodes · {Math.round(projectParts[0]?.ms ?? 0)} ms
                  </p>
                )}
                {notice && <p className="text-[length:var(--text-xs)] text-[color:var(--fg-2)]">{notice}</p>}
                <div className="flex flex-col gap-1.5">
                  {projectParts.map(({ rule, pieces }) => {
                    const open = openKind === rule.id;
                    return (
                      <div key={rule.id} className="overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)]">
                        <button onClick={() => setOpenKind(open ? null : rule.id)} aria-expanded={open} className="flex w-full items-center gap-2 px-2.5 py-2 text-left hover:bg-[var(--bg-3)]">
                          <span className="text-[length:var(--text-sm)] text-[color:var(--fg-1)]">{rule.name}</span>
                          <span className="text-[length:var(--text-xs)] text-[color:var(--text-muted)]">{pieces.length}</span>
                          <span className="ml-auto text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{open ? "Hide" : "Show"}</span>
                        </button>
                        {open && openProject && (
                          <div className="flex flex-col gap-1 border-t border-[color:var(--line-1)] px-2 py-2">
                            {pieces.map((candidate) => (
                              <div key={candidate.trail} className="flex items-center gap-1.5">
                                <button
                                  onClick={() => onInsert(candidate.node, candidate.node.name)}
                                  className="flex min-w-0 flex-1 items-center gap-2 rounded-[var(--radius-sm)] px-1.5 py-1 text-left text-[length:var(--text-xs)] text-[color:var(--fg-2)] hover:bg-[var(--bg-3)]"
                                  title={candidate.trail}
                                >
                                  <span className="truncate">{candidate.node.name}</span>
                                  <span className="ml-auto flex-none text-[color:var(--text-muted)]">{candidate.nodes}</span>
                                </button>
                                <button
                                  onClick={() => {
                                    const result = savePart({ rule, candidate, project: openProject });
                                    setSavedParts(result.parts);
                                    setNotice(result.ok ? `Saved “${candidate.node.name}” to your parts.` : result.reason === "duplicate" ? "That part is already saved." : result.reason === "full" ? "Saved parts are full. Delete a few first." : "Saving is unavailable here.");
                                  }}
                                  className="flex-none rounded-[var(--radius-sm)] border border-[color:var(--line-1)] px-1.5 py-0.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
                                >
                                  Save
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {openProject && projectParts.length === 0 && (
                    <p className="rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-3 py-4 text-center text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
                      Nothing in “{openProject.name}” matched a kind yet. Pages with panels, tables, forms or navs give the most.
                    </p>
                  )}
                </div>
              </>
            )}

            {source === "saved" && (
              <div className="flex flex-col gap-1.5">
                {savedByKind.length === 0 && (
                  <p className="rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-3 py-4 text-center text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
                    Nothing saved yet. Open one of your projects, then Save a part to keep it here.
                  </p>
                )}
                {savedByKind.map(([kindId, group]) => (
                  <div key={kindId} className="overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)]">
                    <p className="px-2.5 py-2 text-[length:var(--text-sm)] text-[color:var(--fg-1)]">{group.kindName} <span className="text-[length:var(--text-xs)] text-[color:var(--text-muted)]">{group.parts.length}</span></p>
                    <div className="flex flex-col gap-1 border-t border-[color:var(--line-1)] px-2 py-2">
                      {group.parts.map((part) => (
                        <div key={part.id} className="flex items-center gap-1.5">
                          <button
                            onClick={() => onInsert(savedPartNode(part), part.name)}
                            className="flex min-w-0 flex-1 flex-col rounded-[var(--radius-sm)] px-1.5 py-1 text-left hover:bg-[var(--bg-3)]"
                            title={`${part.trail} · from ${part.fromName}`}
                          >
                            <span className="truncate text-[length:var(--text-xs)] text-[color:var(--fg-2)]">{part.name}</span>
                            <span className="truncate text-[length:var(--text-xs)] text-[color:var(--text-muted)]">{part.fromName} · {part.nodes} nodes</span>
                          </button>
                          <button
                            onClick={() => setSavedParts(deletePart(part.id))}
                            title="Delete this saved part"
                            className="flex-none rounded-[var(--radius-sm)] border border-[color:var(--line-1)] px-1.5 py-0.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === "templates" && (
          <div className="flex min-h-0 flex-col">
            <div className="flex h-[560px] min-h-0 flex-col">
              <AssetBrowser
                items={templateItems(undefined, catalog)}
                kinds={["template"]}
                cats={catChips(templateItems(undefined, catalog), TEMPLATE_CAT_LABELS)}
                searchPlaceholder="Search templates"
                emptyTitle="No template matches"
                emptyBody="Try another word, or clear the search to see them all."
                onPick={(item) => setOpenTemplateId(item.id.replace("tpl:", ""))}
                renderThumb={(item) => <TemplateThumb id={item.id.replace("tpl:", "")} width={320} height={186} scale={0.42} />}
              />
            </div>

            {openTemplate && templateRoot && (
              <div className="mt-3 rounded-[var(--radius-md)] border border-[color:var(--bg-3)] bg-[var(--bg-2)]">
                <div className="flex items-center gap-2 border-b border-[color:var(--line-1)] px-3 py-2">
                  <span className="text-[length:var(--text-sm)] text-[color:var(--fg-1)]">{openTemplate.name}</span>
                  <span className="truncate text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{openTemplate.blurb}</span>
                  <button
                    onClick={() => onInsert(templateRoot, openTemplate.name)}
                    className="ml-auto flex h-[24px] flex-none items-center gap-1 rounded-[var(--radius-sm)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] px-2.5 text-[length:var(--text-xs)] font-semibold text-[color:var(--bg-0)] hover:bg-white"
                  >
                    Add whole template
                  </button>
                </div>
                <div className="p-3">
                  <div className="w-full overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)]">
                    <Frame node={templateRoot} width={616} height={208} scale={0.6} />
                  </div>
                  <p className="mb-1.5 mt-3 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
                    Parts · click one to move it into {project.name}
                  </p>
                  <div className="max-h-[300px] overflow-auto pr-1">
                    <div className="grid grid-cols-3 gap-1.5">
                      {parts.map((part) => (
                        <button
                          key={part.node.id}
                          title={`${part.trail} · ${part.node.type}`}
                          {...dragPayload(part.node)}
                          onClick={() => onInsert(part.node, part.node.name)}
                          className="group flex flex-col overflow-hidden rounded-[var(--radius-sm)] bg-[var(--bg-0)] text-left hover:border-[#3d3d48]"
                        >
                          <span className="block w-full overflow-hidden border-b border-[color:var(--bg-3)]">
                            <Frame node={part.node} width={198} height={84} scale={0.5} />
                          </span>
                          <span className="flex items-center justify-between px-1.5 py-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
                            <span className="truncate">{part.node.name}</span>
                            <span className="opacity-0 transition group-hover:opacity-100">Add</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
