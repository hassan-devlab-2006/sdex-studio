"use client";

import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { selectionStore, useSelectionIds } from "@/lib/editor/selectionStore";
import { Tree, type NodeRendererProps } from "react-arborist";
import type { ForgeProject, ForgeNode, Selection } from "@/lib/ast/types";
import { PRESETS } from "@/lib/ast/library";
import { ELEMENTS } from "@/lib/ast/registry";
import { FONTS } from "@/lib/ast/fonts";
import { THEME_COLOR_FIELDS, type ForgeTheme } from "@/lib/ast/theme";
import { Icon } from "./Icon";
import { FileText, Folder, Palette, Search } from "lucide-react";
import { collectColors } from "@/lib/ast/ops";

const GROUPS = ["Page sections", "Basic Elements", "Layout", "Advanced"] as const;

/**
 * The theme colours and the project's own colours, each drawn by a component that only re-renders
 * when the colours themselves change.
 *
 * Every one of these is an <input type="color">. When the panel re-rendered on each keystroke of a
 * text block, React re-initialised all of them: that was 78 attribute writes per keystroke and the
 * bulk of the typing stutter. A colour list that did not change now does no work at all.
 */
const ThemeSwatches = memo(
  function ThemeSwatches({
    theme,
    fields,
    onChange,
  }: {
    theme: ForgeTheme;
    fields: { key: keyof ForgeTheme; label: string }[];
    onChange: (key: keyof ForgeTheme, value: string) => void;
  }) {
    const handler = useRef(onChange);
    handler.current = onChange;
    return (
      <div className="mt-1.5 space-y-1">
        {fields.map((field) => (
          <label key={field.key} className="flex h-[26px] items-center gap-2 rounded-[var(--radius-sm)] px-1 transition-colors duration-[var(--motion-hover)] hover:bg-[var(--bg-3)]">
            <span className="relative block h-[16px] w-[16px] flex-none overflow-hidden rounded-[3px] border border-[var(--bg-hover)]" style={{ background: theme[field.key] }}>
              <input
                type="color"
                value={theme[field.key]}
                onChange={(event) => handler.current(field.key, event.target.value)}
                aria-label={field.label}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </span>
            <span className="flex-1 text-[length:var(--text-sm)] text-[color:var(--fg-2)]">{field.label}</span>
            <span className="w-[58px] text-right font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{theme[field.key]}</span>
          </label>
        ))}
      </div>
    );
  },
  (a, b) =>
    a.fields === b.fields &&
    a.fields.every((field) => a.theme[field.key] === b.theme[field.key]),
);

const ProjectColors = memo(
  function ProjectColors({ colors, onRecolor }: { colors: string[]; onRecolor: (from: string, to: string) => void }) {
    const handler = useRef(onRecolor);
    handler.current = onRecolor;
    return (
      <div className="mt-1.5 flex flex-wrap gap-1.5" data-testid="project-colors">
        {colors.map((color) => (
          <label key={color} title={`${color} (change everywhere)`} className="relative block h-[22px] w-[22px] cursor-pointer overflow-hidden rounded-[var(--radius-sm)] border border-[var(--bg-hover)] transition-transform duration-[var(--motion-hover)] hover:scale-[1.08]" style={{ background: color }}>
            <input
              type="color"
              aria-label={`Change ${color} everywhere`}
              value={color.toLowerCase()}
              onChange={(event) => handler.current(color, event.target.value.toUpperCase())}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        ))}
      </div>
    );
  },
  (a, b) => a.colors.length === b.colors.length && a.colors.every((color, index) => color === b.colors[index]),
);

export function ControlsPanel({
  activePageId,
  width = 285,
  onResizeStart,
  projects,
  activeProjectId,
  onSelectProject,
  onSelectNodes,
  onInsertPreset,
  theme,
  onThemeChange,
  onPalette,
  onRecolor,
  onReplaceText,
  onReorderNode,
  onReorderNodes,
  onTreeDragStart,
  onTreeDragEnd,
}: {
  width?: number;
  onResizeStart?: (event: React.PointerEvent) => void;
  projects: ForgeProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onSelectNodes: (ids: string[]) => void;
  onInsertPreset: (presetId: string) => void;
  theme: ForgeTheme;
  onThemeChange: (key: keyof ForgeTheme, value: string) => void;
  onPalette?: (pal: Partial<ForgeTheme>) => void;
  onRecolor: (from: string, to: string) => void;
  onReplaceText: (find: string, rep: string) => number;
  onReorderNode: (nodeId: string, parentId: string, index: number) => void;
  /** The same reorder for a whole selection, in document order, as one change. */
  onReorderNodes: (ids: string[], parentId: string, index: number) => void;
  /** A tree row leaving the panel: the canvas needs the drag before it can accept the drop. */
  onTreeDragStart: (nodeId: string) => void;
  onTreeDragEnd: () => void;
  activePageId?: string;
}) {
  const [findText, setFindText] = useState("");
  const [repText, setRepText] = useState("");
  const [repMsg, setRepMsg] = useState("");
  const [query, setQuery] = useState("");
  const [closedGroups, setClosedGroups] = useState<Set<string>>(new Set());
  const [themeOpen, setThemeOpen] = useState(false);
  const [tab, setTab] = useState<"insert" | "layers" | "pages">("layers");
  const [replaceOpen, setReplaceOpen] = useState(false);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const needle = query.trim().toLowerCase();
  /**
   * The tree filters on a needle that settles, not on every keystroke: filtering and rebuilding a
   * 2,500-node tree between two keypresses is what made typing stutter.
   */
  const [treeNeedle, setTreeNeedle] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setTreeNeedle(needle), 140);
    return () => window.clearTimeout(t);
  }, [needle]);

  const pieces = useMemo(() => {
    const filtered = needle ? PRESETS.filter((p) => `${p.label} ${p.group}`.toLowerCase().includes(needle)) : PRESETS;
    return GROUPS.map((group) => ({ group, items: filtered.filter((p) => p.group === group) })).filter((g) => g.items.length > 0);
  }, [needle]);

  const tree = useMemo(
    () => (treeNeedle ? filterTree(activeProject.ast, treeNeedle) : activeProject.ast),
    [activeProject.ast, treeNeedle],
  );

  const layerData = useMemo(() => (tree ? [toLayerItem(tree)] : []), [tree]);

  /** One click selects, shift or ctrl/cmd adds or removes, exactly like a click on the canvas. */
  const pick = useCallback(
    (id: string, additive: boolean) => {
      if (!additive) { onSelectNodes([id]); return; }
      const ids = selectionStore.idsFor(activeProjectId);
      onSelectNodes(ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]);
    },
    [onSelectNodes, activeProjectId],
  );

  const treeDrag = useMemo(
    () => ({ start: (id: string) => onTreeDragStart(id), end: () => onTreeDragEnd() }),
    [onTreeDragStart, onTreeDragEnd],
  );
  // The panel body scrolls, so the tree can be taller than the old 18-row box: 18 rows at 626 nodes
  // meant scrolling a tiny window inside a panel that also scrolls.
  const treeHeight = useMemo(
    () => Math.min(Math.max(countNodes(tree ?? activeProject.ast), 5), 26) * 26,
    [tree, activeProject.ast],
  );

  const colors = useMemo(() => collectColors(activeProject.ast, 24), [activeProject.ast]);
  const themeFields = useMemo(
    () => (needle ? THEME_COLOR_FIELDS.filter((f) => f.label.toLowerCase().includes(needle)) : THEME_COLOR_FIELDS),
    [needle],
  );
  const treeMatches = treeNeedle && tree ? countNodes(tree) : 0;

  return (
    <aside aria-label="Project controls" className="relative flex min-w-0 flex-col border-r border-[color:var(--line-2)] bg-[var(--bg-2)]" style={{ width }}>
      <div className="mx-2 mt-2 flex h-[30px] items-center gap-2 rounded-[7px] bg-[#161616] px-2">
        <Folder size={14} strokeWidth={1.5} className="flex-none text-[#8a8a8a]" />
        <select
          aria-label="Active project"
          value={activeProject.id}
          onChange={(event) => onSelectProject(event.target.value)}
          className="w-full appearance-none bg-transparent text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none"
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id} className="bg-[var(--bg-2)]">
              {project.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex h-[44px] flex-none items-center gap-1 border-b border-[#1c1c1c] px-2" data-testid="panel-header">
        {([["pages", "Pages"], ["layers", "Layers"], ["insert", "Parts"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-testid={`rail-tab-${id}`}
            onClick={() => { setThemeOpen(false); setTab(id); }}
            aria-pressed={!themeOpen && tab === id}
            className={`h-[26px] rounded-[7px] px-2.5 text-[12px] font-medium transition-colors ${
              !themeOpen && tab === id ? "bg-[#242424] text-white" : "text-[#8a8a8a] hover:bg-[#1a1a1a] hover:text-white"
            }`}
          >{label}</button>
        ))}
        <button
          type="button"
          onClick={() => setThemeOpen((v) => !v)}
          aria-pressed={themeOpen}
          title="Theme tokens"
          aria-label="Theme tokens"
          className={`ml-auto flex h-[26px] w-[26px] items-center justify-center rounded-[7px] ${themeOpen ? "bg-[#242424] text-white" : "text-[#8a8a8a] hover:bg-[#1a1a1a] hover:text-white"}`}
        ><Palette size={15} strokeWidth={1.5} /></button>
      </div>

      <div className="px-2 pb-1 pt-1.5">
        <div className="flex h-[28px] items-center gap-2 rounded-[7px] bg-[#161616] px-2">
          <Search size={14} strokeWidth={1.5} className="flex-none text-[#7a7a7a]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={themeOpen ? "Search theme tokens" : "Search"}
            aria-label="Search pieces and layers"
            className="w-full bg-transparent text-[length:var(--text-sm)] text-[color:var(--fg-2)] outline-none placeholder:text-[var(--text-secondary)]"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-[length:var(--text-sm)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]">✕</button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
        {!themeOpen && tab === "pages" && (
          <div className="mt-1" data-testid="rail-pages">
            {activeProject.ast.children.filter((n) => n.type === "Section").map((n) => {
              const label = String(n.props.view ?? n.name);
              const here = n.id === activePageId;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onSelectNodes([n.id])}
                  className={`mb-0.5 flex h-[30px] w-full items-center gap-2 rounded-[7px] px-2 text-left text-[12px] ${here ? "bg-[#242424] text-white" : "text-[#b0b0b0] hover:bg-[#1a1a1a] hover:text-white"}`}
                >
                  <FileText size={14} strokeWidth={1.5} className="flex-none text-[#7a7a7a]" />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  <span className="font-mono text-[10px] text-[#5a5a5a]">{n.children.length}</span>
                </button>
              );
            })}
            {activeProject.ast.children.filter((n) => n.type === "Section").length === 0 && (
              <p className="px-2 py-3 text-[11.5px] leading-[1.5] text-[#6a6a6a]">No pages yet. Add a frame from the top bar.</p>
            )}
          </div>
        )}

        {!themeOpen && tab === "insert" && pieces.length > 0 && (
          <div className="mt-4 border-t border-[color:var(--bg-4)] pt-2">
            {pieces.map(({ group, items }) => {
              const closed = closedGroups.has(group);
              return (
                <div key={group} className="mt-2">
                  <button
                    type="button"
                    onClick={() => setClosedGroups((prev) => { const next = new Set(prev); if (next.has(group)) next.delete(group); else next.add(group); return next; })}
                    aria-expanded={!closed}
                    className="mb-1 flex w-full items-center gap-1 px-0.5 text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"
                  >
                    <span className="w-3 text-[length:var(--text-xs)] text-[var(--text-secondary)]">{closed ? "▸" : "▾"}</span>
                    {group}
                    <span className="ml-auto font-normal tracking-normal text-[var(--text-muted)]">{items.length}</span>
                  </button>
                  {!closed && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {items.map((preset) => (
                        <button
                          key={preset.id}
                          draggable
                          onDragStart={(event) => {
                            event.dataTransfer.setData("application/x-forge-preset", preset.id);
                            event.dataTransfer.effectAllowed = "copy";
                          }}
                          onClick={() => onInsertPreset(preset.id)}
                          title={`Insert ${preset.label}`}
                          className="group flex min-h-[58px] w-full flex-col items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-raised)] px-1.5 py-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <Icon name={preset.icon} size={16} />
                          <span className="w-full text-center text-[length:var(--text-xs)] leading-[1.25] text-[color:var(--fg-3)] group-hover:text-[color:var(--fg-2)]">{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!themeOpen && tab === "layers" && (
        <div className="mt-1">
          <div className="mb-1 flex items-center gap-1 px-0.5 text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-3)]">
            Layers
            <span className="ml-auto font-normal tracking-normal text-[var(--text-muted)]">{treeMatches || countNodes(activeProject.ast)}</span>
          </div>
          <div className="mb-1.5 rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-2)]">
            <button
              type="button"
              onClick={() => setReplaceOpen((v) => !v)}
              aria-expanded={replaceOpen}
              className="flex h-[26px] w-full items-center gap-1.5 px-2 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]"
            >
              <span className="w-3 text-[length:var(--text-xs)] text-[var(--text-secondary)]">{replaceOpen ? "▾" : "▸"}</span>
              Find &amp; replace
              <span className="ml-auto font-mono text-[length:var(--text-xs)] text-[var(--text-muted)]">whole project</span>
            </button>
            {replaceOpen && (
              <div className="space-y-1.5 px-2 pb-2" data-testid="replace-text">
                <input aria-label="Find text" placeholder="Find (e.g. Claude)" value={findText} onChange={(e) => { setFindText(e.target.value); setRepMsg(""); }} className="h-[26px] w-full rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-2)] outline-none focus:border-[color:var(--line-2)]" />
                <input aria-label="Replace with" placeholder="Replace with" value={repText} onChange={(e) => { setRepText(e.target.value); setRepMsg(""); }} className="h-[26px] w-full rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-2)] outline-none focus:border-[color:var(--line-2)]" />
                <button
                  type="button"
                  onClick={() => { const n = onReplaceText(findText, repText); setRepMsg(n ? `Replaced in ${n} place${n === 1 ? "" : "s"}` : "No match found"); }}
                  disabled={!findText}
                  className="h-[26px] w-full rounded-[var(--radius-sm)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[length:var(--text-sm)] font-semibold text-[color:var(--bg-0)] hover:bg-white disabled:opacity-40"
                >Replace everywhere</button>
                {repMsg && <div className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]" data-testid="replace-msg">{repMsg}</div>}
              </div>
            )}
          </div>
          <div className="py-0.5">
            {tree ? (
              <LayerPick.Provider value={pick}>
              <LayerDrag.Provider value={treeDrag}>
              <SelectionScope projectId={activeProject.id}>
              <Tree<LayerItem>
                key={`${activeProject.id}:${treeNeedle}`}
                data={layerData}
                idAccessor="id"
                childrenAccessor="children"
                openByDefault
                rowHeight={26}
                indent={12}
                width="100%"
                height={treeHeight}
                disableMultiSelection
                disableSelect
                disableDrag={(item) => item.type === "Page"}
                disableDrop={({ parentNode }) => {
                  const type = parentNode?.data?.type;
                  return !type || !ELEMENTS[type]?.container;
                }}
                onMove={({ dragIds, parentId, index }) => {
                  const moved = dragIds[0];
                  if (!moved) return;
                  // A row that is part of a multi-selection drags the whole selection, exactly as on
                  // the canvas; a row outside it drags on its own.
                  const picked = selectionStore.idsFor(activeProjectId);
                  const carried = picked.length > 1 && picked.includes(moved) ? picked : [moved];
                  if (carried.length > 1) onReorderNodes(carried, parentId ?? activeProject.ast.id, index);
                  else onReorderNode(moved, parentId ?? activeProject.ast.id, index);
                }}
                renderDragPreview={({ dragIds }) => {
                  const node = dragIds[0] ? findById(activeProject.ast, dragIds[0]) : null;
                  const picked = selectionStore.idsFor(activeProjectId);
                  const count = picked.length > 1 && dragIds[0] && picked.includes(dragIds[0]) ? picked.length : 1;
                  return (
                    <div className="flex h-[26px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--bg-hover)] bg-[var(--bg-3)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-1)] shadow-[0_12px_30px_rgba(0,0,0,0.6)]">
                      <Icon name={node ? ELEMENTS[node.type]?.icon ?? "box" : "box"} size={14} className="text-[color:var(--fg-3)]" />
                      <span className="max-w-[160px] truncate">{count > 1 ? `${count} layers` : node?.name ?? "Layer"}</span>
                      {count === 1 && <span className="font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{(node?.type ?? "").toLowerCase()}</span>}
                    </div>
                  );
                }}
              >
                {LayerNode}
              </Tree>
              </SelectionScope>
              </LayerDrag.Provider>
              </LayerPick.Provider>
            ) : (
              <p className="px-1 py-2 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">No layer matches &ldquo;{query}&rdquo;.</p>
            )}
          </div>
        </div>

        )}

        <div className="mt-1">

          {(
            <div>
              <SectionTitle right={`${themeFields.length}`}>Design styles</SectionTitle>
              <ThemeSwatches theme={theme} fields={themeFields} onChange={onThemeChange} />

              <SectionTitle>Fonts and corners</SectionTitle>
              <label className="flex h-[26px] items-center gap-2 px-1">
                <span className="flex-1 text-[length:var(--text-sm)] text-[color:var(--fg-2)]">Font</span>
                <select
                  aria-label="Theme font"
                  value={theme.font}
                  onChange={(event) => onThemeChange("font", event.target.value)}
                  className="h-[22px] w-[118px] rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-1 text-[length:var(--text-xs)] text-[color:var(--fg-2)]"
                >
                  {FONTS.map((font) => (
                    <option key={font.id} value={font.stack}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex h-[26px] items-center gap-2 px-1">
                <span className="flex-1 text-[length:var(--text-sm)] text-[color:var(--fg-2)]">Corner roundness</span>
                <input
                  aria-label="Corner roundness"
                  value={theme.radius}
                  onChange={(event) => onThemeChange("radius", event.target.value)}
                  className="h-[22px] w-[58px] rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-2)]"
                />
              </label>

              <SectionTitle right={`${colors.length}`}>Colors in this project</SectionTitle>
              <ProjectColors colors={colors} onRecolor={onRecolor} />

            </div>
          )}
        </div>
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the build panel"
        onPointerDown={onResizeStart}
        className="absolute right-0 top-0 z-10 h-full w-[5px] cursor-col-resize hover:bg-[var(--border)]"
      />
    </aside>
  );
}

function SectionTitle({ children, right }: { children: React.ReactNode; right?: string }) {
  return (
    <div className="mb-1.5 mt-3 flex items-baseline gap-2 px-0.5">
      <span className="text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-3)]">{children}</span>
      {right && <span className="ml-auto font-mono text-[length:var(--text-xs)] text-[var(--text-muted)]">{right}</span>}
    </div>
  );
}

function countNodes(node: ForgeNode): number {
  return 1 + node.children.reduce((total, child) => total + countNodes(child), 0);
}

function filterTree(node: ForgeNode, needle: string): ForgeNode | null {
  const self = `${node.name} ${node.type}`.toLowerCase().includes(needle);
  const kids = node.children.map((child) => filterTree(child, needle)).filter((child): child is ForgeNode => child !== null);
  if (self || kids.length) return { ...node, children: self ? node.children : kids };
  return null;
}

/**
 * A row's data is the tree, not the selection: the selection is read from context, so picking a row
 * does not rebuild every row's data. On a big document that was the difference between a click that
 * felt instant and one that rebuilt thousands of objects before anything moved.
 */
type LayerItem = { id: string; name: string; type: string; children: LayerItem[] };

function toLayerItem(node: ForgeNode): LayerItem {
  return { id: node.id, name: node.name, type: node.type, children: node.children.map(toLayerItem) };
}

const LayerSelection = createContext<Set<string>>(new Set());

/**
 * The set a layer row reads. It subscribes to the selection store on its own and passes the tree
 * through untouched, so picking a row redraws the rows that changed highlight and leaves the tree
 * (and its 2,500-node node model) exactly as it was.
 */
function SelectionScope({ projectId, children }: { projectId: string; children: React.ReactNode }) {
  const ids = useSelectionIds(projectId);
  const set = useMemo(() => new Set(ids), [ids]);
  return <LayerSelection.Provider value={set}>{children}</LayerSelection.Provider>;
}

/** How a layer row asks the panel to change the selection: the id, and whether a modifier was held. */
const LayerPick = createContext<(id: string, additive: boolean) => void>(() => {});
const LayerDrag = createContext<{ start: (id: string) => void; end: () => void }>({ start: () => {}, end: () => {} });

function findById(root: ForgeNode, id: string): ForgeNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const hit = findById(child, id);
    if (hit) return hit;
  }
  return null;
}

function LayerNode({ node, style, dragHandle }: NodeRendererProps<LayerItem>) {
  const selected = useContext(LayerSelection).has(node.data.id);
  const pick = useContext(LayerPick);
  const treeDrag = useContext(LayerDrag);
  const icon = ELEMENTS[node.data.type]?.icon ?? "box";
  const draggable = node.data.type !== "Page";

  return (
    <div style={style}>
      <div
        onClick={(event) => {
          // Shift and ctrl/cmd both mean "add or remove this one", the same as on the canvas. The
          // row owns its own click so the tree's single-selection state cannot fight the panel's.
          event.stopPropagation();
          pick(node.data.id, event.shiftKey || event.metaKey || event.ctrlKey);
        }}
        aria-selected={selected}
        data-layer-id={node.data.id}
        className={`group flex h-[26px] cursor-default items-center gap-1.5 rounded-[var(--radius-sm)] pr-1.5 text-[length:var(--text-sm)] ${
          selected ? "bg-[var(--bg-3)] text-[color:var(--fg-1)] shadow-[inset_0_0_0_1px_#2f2f39]" : "text-[color:var(--fg-2)] hover:bg-[var(--bg-3)]"
        }`}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            if (!node.isLeaf) node.toggle();
          }}
          aria-label={node.isOpen ? "Collapse layer" : "Expand layer"}
          className={`flex w-[10px] justify-center text-[length:var(--text-xs)] text-[color:var(--fg-3)] ${node.isLeaf ? "opacity-0" : ""}`}
        >
          {node.isOpen ? "▾" : "▸"}
        </button>
        <div
          ref={draggable ? dragHandle : undefined}
          // The canvas only accepts a drop it knows the source of, so a tree drag announces itself
          // the same way a canvas drag does. Inside the tree, arborist does its own reordering.
          onDragStart={draggable ? () => treeDrag.start(node.data.id) : undefined}
          onDragEnd={draggable ? () => treeDrag.end() : undefined}
          aria-label={draggable ? `Drag ${node.data.name} to reorder` : undefined}
          className={`flex h-[18px] w-[14px] flex-none items-center justify-center rounded-[3px] text-[color:var(--fg-3)] ${
            draggable ? "cursor-grab hover:bg-[var(--bg-4)]" : ""
          }`}
        >
          <Icon name={icon} size={14} className={selected ? "text-[color:var(--fg-2)]" : "text-[color:var(--fg-3)]"} />
        </div>
        <span title={node.data.name} className="flex-1 truncate text-left">
          {node.data.name}
        </span>
        <span className="font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)] group-hover:text-[color:var(--fg-3)]">{node.data.type.toLowerCase()}</span>
      </div>
    </div>
  );
}
