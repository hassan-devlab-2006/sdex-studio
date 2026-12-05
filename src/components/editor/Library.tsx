"use client";

import { useEffect, useMemo, useState } from "react";
import type { ForgeNode, ForgeProject } from "@/lib/ast/types";
import { uid } from "@/lib/ast/types";
import { ELEMENTS } from "@/lib/ast/registry";
import { ICONS } from "@/lib/ast/icons";
import { FONTS } from "@/lib/ast/fonts";
import { ELEMENT_GROUPS } from "@/lib/ast/element-styles";
import { templateParts } from "@/lib/ast/templates";
import { CATALOG_CATEGORIES, TEMPLATE_CATALOG, type CatalogTemplate } from "@/lib/ast/templates/catalog";
import { loadTemplateBuild } from "@/lib/ast/templates/loaders";
import { ApiConnect } from "./ApiConnect";
import { AgentCrew } from "./AgentCrew";
import { PRESETS } from "@/lib/ast/library";
import { PACKS, PACK_FAMILIES, packNode } from "@/lib/ast/mascotPacks";
import { CHARS2D, CHAR2D_GROUPS, charNode } from "@/lib/ast/characters";
import { PreviewFrame, type PreviewHandlers } from "./Preview";

const NOOP: PreviewHandlers = {
  selectedId: null,
  dropTargetId: null,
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
  { id: "elements", label: "UI elements" },
  { id: "templates", label: "Templates" },
  { id: "mascots", label: "Characters" },
  { id: "agents", label: "Agents" },
];

function SectionHead({ t, n }: { t: string; n: number }) {
  return <p className="mb-1.5 text-[9.5px] uppercase tracking-[0.12em] text-[color:var(--fg-3)]">{t} <span className="text-[#5f5f6a]">{n}</span></p>;
}

function TemplateThumb({ id, width, height, scale = 1 }: { id: string; width: number; height: number; scale?: number }) {
  const [node, setNode] = useState<ForgeNode | null>(null);
  useEffect(() => {
    let live = true;
    void loadTemplateBuild(id).then((b) => { if (live && b) setNode(b()); });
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
  onInsert: (node: ForgeNode, label: string) => void;
  onApplyFont: (stack: string, label: string) => void;
  onClose: () => void;
}) {
  const [section, setSection] = useState<Section>(initialSection ?? "all");
  const [openTemplateId, setOpenTemplateId] = useState<string | null>(TEMPLATE_CATALOG[0].id);
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [allQ, setAllQ] = useState("");
  const [packFam, setPackFam] = useState<string>("all");

  const visibleTemplates = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, "");
    const nn = norm(needle);
    const rank = (name: string) => { const m = norm(name); return !nn ? 3 : m === nn ? 0 : m.startsWith(nn) && m.length - nn.length <= 1 ? 1 : m.startsWith(nn) ? 2 : 3; };
    return TEMPLATE_CATALOG.filter((template) => {
      const inCategory = category === "all" || template.category === category;
      const matches = !needle || `${template.name} ${template.blurb}`.toLowerCase().includes(needle) || norm(template.name).includes(nn);
      return inCategory && matches;
    }).map((t, i) => ({ t, i, r: rank(t.name) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.t).slice(0, 60);
  }, [category, query]);

  const openTemplate: CatalogTemplate | null =
    TEMPLATE_CATALOG.find((t) => t.id === openTemplateId) ?? null;
  const [templateRoot, setTemplateRoot] = useState<ForgeNode | null>(null);
  useEffect(() => {
    let live = true;
    setTemplateRoot(null);
    if (openTemplate) void loadTemplateBuild(openTemplate.id).then((b) => { if (live && b) setTemplateRoot(b()); });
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
        <span className="forge-label">Library</span>
        <div className="flex gap-px rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-0.5">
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
              className="h-[34px] w-full rounded-[var(--radius-md)] border border-[color:var(--bg-3)] bg-[var(--bg-2)] px-3 text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none placeholder:text-[#6f6f7a] focus:border-[color:var(--line-3)]"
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
              const tpls = TEMPLATE_CATALOG.filter((t) => has(t.name + " " + t.category + " template"));
              const fonts = FONTS.filter((f) => has(f.label + " font"));
              return (
                <>
                  {secs.length > 0 && <div><SectionHead t="Page sections" n={secs.length} /><div className="flex flex-wrap gap-1.5">{secs.map((x) => <button type="button" key={x.id} className={chip} onClick={() => onPreset ? onPreset(x.id) : undefined}>{x.label}</button>)}</div></div>}
                  {basics.length > 0 && <div><SectionHead t="Elements" n={basics.length} /><div className="flex flex-wrap gap-1.5">{basics.map((x) => <button type="button" key={x.id} className={chip} onClick={() => onPreset ? onPreset(x.id) : undefined}>{x.label}</button>)}</div></div>}
                  {chars.length > 0 && <div><SectionHead t="Characters (outfit and animation included)" n={chars.length} /><div className="grid grid-cols-6 gap-1.5">{chars.map((pk) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <button type="button" key={pk.id} title={pk.name} {...dragPayload(packNode(pk))} onClick={() => onInsert(packNode(pk), pk.name)} className="overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[#242428] hover:border-[color:var(--line-3)]"><img loading="lazy" decoding="async" src={`/mascots/${pk.id}.png`} alt={pk.name} draggable={false} className="forge-keep block h-[78px] w-full object-contain" /></button>))}</div></div>}
                  {icons.length > 0 && <div><SectionHead t="Icons" n={icons.length} /><div className="grid grid-cols-10 gap-1.5">{icons.map((icon) => (
                    <button type="button" key={icon.id} title={icon.label} {...dragPayload(iconNode(icon.id))} onClick={() => onInsert(iconNode(icon.id), icon.label)} className="flex h-[38px] items-center justify-center rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] text-[color:var(--fg-2)] hover:border-[color:var(--line-3)] hover:text-white"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: icon.inner }} /></button>))}</div></div>}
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
                  className="group flex h-[104px] flex-col items-start justify-between rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-3 text-left hover:border-[color:var(--line-2)] hover:bg-[var(--bg-3)]"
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
                    <span className="mt-1 flex items-center justify-between text-[9.5px] text-[color:var(--fg-3)]">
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
                  <p className="mb-1 text-[9.5px] uppercase tracking-[0.12em] text-[color:var(--fg-3)]">{g}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {CHARS2D.filter((c) => c.group === g).map((c) => (
                      <div key={c.id} className="overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)]">
                        <button type="button" {...dragPayload(charNode(c))} onClick={() => onInsert(charNode(c), c.name)} title={c.credit} className="block w-full hover:bg-[var(--bg-3)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img loading="lazy" decoding="async" src={c.animated ? `/characters/${c.id}.svg` : `/characters/${c.id}.png`} alt={c.name} draggable={false} className="forge-keep block h-[110px] w-full object-contain bg-[#242428]" />
                        </button>
                        <div className="flex items-center justify-between px-2 pt-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)]"><span>{c.name}</span>{c.animated && <button type="button" onClick={() => onInsert(charNode(c, false), c.name + " (static)")} className="rounded border border-[color:var(--line-2)] px-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)] hover:text-white">PNG</button>}</div>
                        <p className="px-2 pb-1.5 text-[8.5px] leading-[1.35] text-[#6f6f7a]">{c.credit}</p>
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
                <button type="button" key={pk.id} {...dragPayload(packNode(pk))} onClick={() => onInsert(packNode(pk), pk.name)} className="group overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] text-left hover:border-[color:var(--line-2)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img loading="lazy" decoding="async" src={`/mascots/${pk.id}.png`} alt={pk.name} draggable={false} className="forge-keep block h-[150px] w-full object-contain bg-[#242428]" />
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
                  className="flex h-[76px] flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)] hover:bg-[var(--bg-3)] hover:text-[color:var(--fg-1)]"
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
          <div className="flex flex-col gap-4">
            <p className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
              Every element comes in several styles. Click to insert it into the selection, or drag it where you want it.
            </p>
            {ELEMENT_GROUPS.map((group) => (
              <div key={group.id}>
                <p className="mb-1.5 text-[9.5px] uppercase tracking-[0.12em] text-[color:var(--fg-3)]">{group.name}</p>
                <div className="grid grid-cols-2 gap-2">
                  {group.items.map((item) => {
                    const node = item.build();
                    return (
                      <button
                        key={item.id}
                        {...dragPayload(node)}
                        onClick={() => onInsert(node, item.name)}
                        className="group flex h-[104px] flex-col justify-between overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-2.5 text-left hover:border-[color:var(--line-2)] hover:bg-[var(--bg-3)]"
                      >
                        <span className="flex w-full flex-1 items-start justify-center overflow-hidden">
                          <Frame node={node} width={300} height={84} />
                        </span>
                        <span className="mt-1.5 flex items-center justify-between text-[9.5px] text-[color:var(--fg-3)]">
                          <span>{item.name}</span>
                          <span className="opacity-0 transition group-hover:opacity-100">Add</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {section === "templates" && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <div className="flex flex-1 flex-wrap gap-1">
                <button
                  onClick={() => setCategory("all")}
                  className={`h-[22px] rounded-[var(--radius-sm)] border px-2 text-[9.5px] ${
                    category === "all"
                      ? "border-[#3d3d48] bg-[var(--bg-4)] text-[color:var(--fg-1)]"
                      : "border-[color:var(--line-1)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"
                  }`}
                >
                  All · {TEMPLATE_CATALOG.length}
                </button>
                {CATALOG_CATEGORIES.map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => setCategory(entry.id)}
                    className={`h-[22px] rounded-[var(--radius-sm)] border px-2 text-[9.5px] ${
                      category === entry.id
                        ? "border-[#3d3d48] bg-[var(--bg-4)] text-[color:var(--fg-1)]"
                        : "border-[color:var(--line-1)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"
                    }`}
                  >
                    {entry.label} · {entry.count}
                  </button>
                ))}
              </div>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search templates"
                className="h-[22px] w-[132px] rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] bg-[var(--bg-2)] px-2 text-[9.5px] text-[color:var(--fg-2)] outline-none placeholder:text-[color:var(--fg-3)]"
              />
            </div>
            <p className="mb-2 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
              Complete interfaces, every panel populated. Take the whole thing, or open one and lift out a single part.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {visibleTemplates.map((template) => {
                const active = openTemplateId === template.id;
                return (
                  <div
                    key={template.id}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === "Enter") setOpenTemplateId(template.id); }}
                    onClick={() => setOpenTemplateId(template.id)}
                    className={`group flex cursor-pointer flex-col overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--bg-3)] text-left transition-[border-color,box-shadow,transform] duration-150 ${
                      active
                        ? "border-[color:var(--accent)] shadow-[0_0_0_1px_var(--accent),0_10px_28px_rgba(0,0,0,0.45)]"
                        : "border-[color:var(--line-2)] hover:-translate-y-[1px] hover:border-[color:var(--line-3)] hover:shadow-[0_10px_24px_rgba(0,0,0,0.4)]"
                    }`}
                  >
                    <span className="block w-full overflow-hidden border-b border-[color:var(--line-2)] bg-[var(--bg-2)]">
                      <TemplateThumb id={template.id} width={320} height={186} scale={0.42} />
                    </span>
                    <span className="flex items-baseline justify-between gap-2 px-3 py-2.5">
                      <span className="truncate text-[length:var(--text-lg)] font-medium text-[color:var(--fg-1)]">{template.name}</span>
                      <span className="flex-none text-[length:var(--text-xs)] uppercase tracking-[0.1em] text-[color:var(--fg-3)]">
                        {template.archetype}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>

            {openTemplate && templateRoot && (
              <div className="mt-3 rounded-[var(--radius-md)] border border-[color:var(--bg-3)] bg-[var(--bg-2)]">
                <div className="flex items-center gap-2 border-b border-[color:var(--line-1)] px-3 py-2">
                  <span className="text-[length:var(--text-sm)] text-[color:var(--fg-1)]">{openTemplate.name}</span>
                  <span className="truncate text-[9.5px] text-[color:var(--fg-3)]">{openTemplate.blurb}</span>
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
                  <p className="mb-1.5 mt-3 text-[9.5px] uppercase tracking-[0.12em] text-[color:var(--fg-3)]">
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
                          className="group flex flex-col overflow-hidden rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-0)] text-left hover:border-[#3d3d48]"
                        >
                          <span className="block w-full overflow-hidden border-b border-[color:var(--bg-3)]">
                            <Frame node={part.node} width={198} height={84} scale={0.5} />
                          </span>
                          <span className="flex items-center justify-between px-1.5 py-1 text-[8.5px] text-[color:var(--fg-3)]">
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
