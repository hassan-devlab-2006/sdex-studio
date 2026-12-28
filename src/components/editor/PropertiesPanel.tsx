"use client";

/**
 * The properties panel: the right-hand side of assembling a block.
 *
 * Rows are described as data and drawn by one renderer (see fields/AutoField), which is what keeps
 * every control the same height, the same label column and the same focus treatment. It is also
 * what makes the panel cheap to type in: a row whose value did not change skips its own render, so
 * typing into one text field no longer re-renders the other forty controls.
 */

import { memo, useMemo, useState } from "react";
import { CharacterStudio } from "./CharacterStudio";
import { CHARACTER_DEFAULTS } from "@/lib/ast/character";
import type { ForgeNode } from "@/lib/ast/types";
import { ELEMENTS } from "@/lib/ast/registry";
import { AutoField, Row, type FieldSpec } from "./fields/AutoField";
import { Icon } from "./Icon";
import {
  AlignCenterVertical, AlignEndVertical, AlignHorizontalJustifyCenter, AlignStartVertical,
  AlignVerticalJustifyCenter, ChevronDown, ChevronRight, Plus, TextAlignCenter, TextAlignEnd, TextAlignStart,
} from "lucide-react";

/* Field descriptors are built once, outside the component, so a row's identity never changes. */

const S = {
  width: { kind: "length", key: "width", label: "Width", placeholder: "auto", step: 4 },
  height: { kind: "length", key: "height", label: "Height", placeholder: "auto", step: 4 },
  display: {
    kind: "segment",
    key: "display",
    label: "Layout",
    options: [
      { value: "block", label: "Block" },
      { value: "flex", label: "Flex" },
      { value: "grid", label: "Grid" },
      { value: "", label: "Auto" },
    ],
  },
  direction: {
    kind: "segment",
    key: "flexDirection",
    label: "Flow",
    options: [
      { value: "row", label: "Row" },
      { value: "column", label: "Column" },
    ],
  },
  alignItems: {
    kind: "select",
    key: "alignItems",
    label: "Align",
    options: [
      { value: "", label: "Default" },
      { value: "flex-start", label: "Start" },
      { value: "center", label: "Center" },
      { value: "flex-end", label: "End" },
      { value: "stretch", label: "Stretch" },
      { value: "start", label: "Start (grid)" },
      { value: "end", label: "End (grid)" },
    ],
  },
  justifyContent: {
    kind: "select",
    key: "justifyContent",
    label: "Spread",
    options: [
      { value: "", label: "Default" },
      { value: "flex-start", label: "Start" },
      { value: "center", label: "Center" },
      { value: "flex-end", label: "End" },
      { value: "space-between", label: "Between" },
      { value: "space-around", label: "Around" },
    ],
  },
  columns: {
    kind: "select",
    key: "gridColumns",
    label: "Columns",
    options: [
      { value: "", label: "Default" },
      { value: "1", label: "1" },
      { value: "2", label: "2" },
      { value: "3", label: "3" },
      { value: "4", label: "4" },
      { value: "5", label: "5" },
      { value: "6", label: "6" },
    ],
  },
  gap: { kind: "length", key: "gap", label: "Gap", placeholder: "0", step: 2 },
  padding: { kind: "length", key: "padding", label: "Inner", placeholder: "0", step: 2 },
  margin: { kind: "length", key: "margin", label: "Outer", placeholder: "0", step: 2 },
  font: { kind: "font", key: "fontFamily", label: "Font" },
  fontSize: { kind: "length", key: "fontSize", label: "Size", placeholder: "theme", step: 1 },
  fontWeight: {
    kind: "select",
    key: "fontWeight",
    label: "Weight",
    options: [
      { value: "", label: "Theme" },
      { value: "400", label: "Regular 400" },
      { value: "500", label: "Medium 500" },
      { value: "550", label: "Book 550" },
      { value: "600", label: "Semibold 600" },
      { value: "700", label: "Bold 700" },
    ],
  },
  lineHeight: { kind: "unitless", key: "lineHeight", label: "Line height", placeholder: "1.5", step: 0.1 },
  letterSpacing: { kind: "length", key: "letterSpacing", label: "Tracking", placeholder: "0", step: 0.5 },
  textAlign: {
    kind: "segment",
    key: "textAlign",
    label: "Align",
    options: [
      { value: "left", label: "Left" },
      { value: "center", label: "Center" },
      { value: "right", label: "Right" },
    ],
  },
  background: { kind: "color", key: "background", label: "Fill" },
  color: { kind: "color", key: "color", label: "Text" },
  borderColor: { kind: "color", key: "borderColor", label: "Border" },
  borderWidth: { kind: "length", key: "borderWidth", label: "Thickness", placeholder: "0", step: 1 },
  radius: { kind: "length", key: "borderRadius", label: "Corners", placeholder: "0", step: 2 },
  opacity: { kind: "slider", key: "opacity", label: "Opacity", min: 0, max: 1, step: 0.05, fallback: 1 },
  shadow: {
    kind: "select",
    key: "boxShadow",
    label: "Shadow",
    options: [
      { value: "", label: "None" },
      { value: "0 8px 24px rgba(0,0,0,0.35)", label: "Soft" },
      { value: "0 24px 60px rgba(0,0,0,0.55)", label: "Deep" },
    ],
  },
} satisfies Record<string, FieldSpec>;

const CONTENT_FIELDS: FieldSpec[] = [
  { kind: "text", key: "text", label: "Text" },
  { kind: "text", key: "href", label: "Link", placeholder: "/pricing" },
  { kind: "text", key: "src", label: "Image", placeholder: "/brandimg/…" },
  { kind: "text", key: "alt", label: "Alt text" },
  { kind: "select", key: "level", label: "Heading", options: [
    { value: "", label: "Default" },
    { value: "h1", label: "H1" },
    { value: "h2", label: "H2" },
    { value: "h3", label: "H3" },
  ] },
];

const TYPE_FIELDS: FieldSpec[] = [S.font, S.fontSize, S.fontWeight, S.lineHeight, S.textAlign];
const COLOR_FIELDS: FieldSpec[] = [S.background, S.color, S.borderColor, S.radius];
const SIZE_FIELDS: FieldSpec[] = [S.width, S.height, S.padding, S.margin];
const ADVANCED_FIELDS: FieldSpec[] = [S.letterSpacing, S.borderWidth, S.opacity, S.shadow];

type Values = { value: string; mixed: boolean };

function readValues(list: ForgeNode[], pick: (node: ForgeNode) => string | undefined): Values {
  const values = list.map((node) => pick(node) ?? "");
  const first = values[0] ?? "";
  return { value: first, mixed: values.some((value) => value !== first) };
}


/** The first view shows at most three controls per section; the rest are one click away. */
function FieldList({
  id,
  specs,
  read,
  onChange,
  limit = 3,
}: {
  id: string;
  specs: FieldSpec[];
  read: (key: string) => Values;
  onChange: (key: string, value: string) => void;
  limit?: number;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? specs : specs.slice(0, limit);
  const hidden = specs.length - shown.length;
  return (
    <>
      {shown.map((spec) => {
        const { value, mixed } = read(spec.key);
        return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onChange} />;
      })}
      {hidden > 0 && (
        <button
          type="button"
          data-testid={`more-${id}`}
          onClick={() => setAll(true)}
          className="mt-1 flex h-[22px] items-center gap-1 rounded-[5px] px-1 text-[length:var(--text-xs)] text-[color:var(--fg-4)] transition-colors duration-[var(--motion-hover)] hover:text-[color:var(--fg-2)]"
        >
          <Icon name="down" size={10} />
          {hidden} more
        </button>
      )}
    </>
  );
}

const Section = memo(function Section({
  title,
  count,
  children,
  defaultOpen = true,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-[var(--c-neutral-9)] last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="group/head sticky top-0 z-[1] flex h-[30px] w-full items-center gap-1.5 bg-[#0f0f0f]/95 px-3 text-start backdrop-blur-sm"
      >
        {open
          ? <ChevronDown size={12} strokeWidth={1.5} className="flex-none text-[var(--c-neutral-30)] group-hover/head:text-white" />
          : <ChevronRight size={12} strokeWidth={1.5} className="flex-none text-[var(--c-neutral-30)] group-hover/head:text-white" />}
        <span className="text-[11.5px] font-medium text-[var(--c-neutral-43)]">{title}</span>
        <span aria-hidden title={count !== undefined ? `${count} settings` : undefined} className="ms-auto flex h-[18px] w-[18px] items-center justify-center rounded-[5px] text-[var(--c-neutral-30)] group-hover/head:bg-[var(--c-neutral-15)] group-hover/head:text-white"><Plus size={12} strokeWidth={1.5} /></span>
      </button>
      {open && <div className="px-3 pb-2.5 pt-1">{children}</div>}
    </section>
  );
});

function FooterButton({
  icon,
  label,
  onClick,
  disabled,
  danger,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`flex h-[26px] flex-1 items-center justify-center gap-1.5 rounded-[5px] border border-transparent text-[length:var(--text-xs)] text-[color:var(--fg-3)] transition-colors duration-[var(--motion-hover)] hover:border-[color:var(--line-2)] hover:bg-[var(--bg-3)] hover:text-[color:var(--fg-1)] disabled:pointer-events-none disabled:opacity-30 ${
        danger ? "hover:border-[var(--danger)] hover:bg-[#2a1c1e] hover:text-[var(--danger)]" : ""
      }`}
    >
      <Icon name={icon} size={13} />
      <span className="sr-only">{label}</span>
    </button>
  );
}

export function PropertiesPanel({
  width = 300,
  onResizeStart,
  node,
  nodes,
  onStyle,
  onProp,
  onName,
  onDelete,
  onDuplicate,
  onMove,
  onGroup,
  canGroup,
  selectionLabel,
  editing,
  documentLabel,
  onAgent,
  pageName,
}: {
  width?: number;
  onResizeStart?: (event: React.PointerEvent) => void;
  node: ForgeNode | null;
  nodes?: ForgeNode[];
  onStyle: (key: string, value: string) => void;
  onProp: (key: string, value: string) => void;
  onName: (value: string) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onMove: (direction: -1 | 1) => void;
  onGroup?: () => void;
  canGroup?: boolean;
  selectionLabel?: string;
  /** A text session is open on this block: the panel turns into type controls, with no copy of the text. */
  editing?: boolean;
  /** Which document these settings belong to: project and page, so a count is never ambiguous. */
  documentLabel?: string;
  /** The Agent tab next to Style opens the agent pane; the two are one rail in Framer. */
  onAgent?: () => void;
  /** What this document calls its page, when the page node itself has no name of its own. */
  pageName?: string;
}) {
  const list = useMemo(() => (nodes && nodes.length > 0 ? nodes : node ? [node] : []), [nodes, node]);
  const many = list.length > 1;
  const styleOf = useMemo(() => (key: string) => readValues(list, (n) => n.style[key]), [list]);
  const propOf = useMemo(() => (key: string) => readValues(list, (n) => n.props[key]), [list]);

  const isChar = !many && node?.type === "Character";
  const isPage = !many && node?.type === "Page";
  const propFields = !many && node ? ELEMENTS[node.type]?.propFields ?? [] : [];
  const display = styleOf("display").value;
  const hasText = !many && !!node && typeof node.props.text === "string";
  const isContainer = !many && !!node && (node.children.length > 0 || display === "flex" || display === "grid");
  // Appearance carries the formatting that belongs to this block: type first, then colour.
  const appearanceFields = hasText ? [...TYPE_FIELDS, ...COLOR_FIELDS] : COLOR_FIELDS;

  const contentFields = useMemo(() => {
    if (many) return [];
    const allowed = new Set(propFields.map((field) => field.key));
    return CONTENT_FIELDS.filter((spec) => allowed.has(spec.key));
  }, [many, propFields]);

  const heading = many
    ? `${list.length} blocks`
    : node
      ? node.name
      : "Page";
  const meta = many ? "selection · changes apply to all" : isPage ? "canvas" : "selected";

  return (
    <aside
      aria-label="Properties"
      className="relative flex min-w-0 flex-col border-s border-[color:var(--line-2)] bg-[var(--bg-2)]"
      style={{ width }}
    >
      <div className="flex-none border-b border-[var(--c-neutral-10)]" data-testid="panel-header">
        <div className="flex h-[44px] items-center gap-1 px-2">
          <button
            type="button"
            data-testid="rail-tab-agent"
            onClick={onAgent}
            className="h-[26px] rounded-[7px] px-2.5 text-[12px] font-medium text-[var(--c-neutral-35)] transition-colors hover:bg-[var(--c-neutral-9)] hover:text-white"
          >Agent</button>
          <button
            type="button"
            data-testid="rail-tab-style"
            aria-pressed
            className="h-[26px] rounded-[7px] bg-[var(--c-neutral-15)] px-2.5 text-[12px] font-medium text-white"
          >Style</button>
          <span data-testid="panel-count" className="ms-auto rounded-[5px] bg-[var(--c-neutral-4)] px-1.5 py-[1px] font-mono text-[10px] text-[var(--c-neutral-35)]">
            {selectionLabel ?? (many ? `${list.length}` : node ? node.type.toLowerCase() : "page")}
          </span>
        </div>
        {/* The document the settings belong to, next to the count, so "2 blocks" is never ambiguous. */}
        <div data-testid="panel-document" title={documentLabel} className="truncate px-3 pb-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-4)]">
          {documentLabel ?? "This project"}
        </div>
      </div>

      <div className="flex flex-none items-center gap-2 border-b border-[color:var(--line-1)] px-3 py-2">
        <div
          className={`flex h-[26px] w-[26px] flex-none items-center justify-center rounded-[6px] border ${
            many ? "border-[color:var(--border)] bg-[var(--bg-raised)] text-[color:var(--text-secondary)]" : "border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-2)]"
          }`}
        >
          <Icon name={many ? "layers" : node ? ELEMENTS[node.type]?.icon ?? "box" : "page"} size={14} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[length:var(--text-sm)] font-medium leading-tight text-[color:var(--fg-1)]">{heading}</div>
          <div className="truncate text-[length:var(--text-xs)] leading-tight text-[color:var(--fg-4)]">{meta}</div>
        </div>

      </div>

      <div className="flex flex-none items-center gap-0.5 border-b border-[var(--c-neutral-9)] px-2 py-1.5" data-testid="align-row">
        {([
          [TextAlignStart, "Align text left", { textAlign: "left" }],
          [TextAlignCenter, "Align text centre", { textAlign: "center" }],
          [TextAlignEnd, "Align text right", { textAlign: "right" }],
          [AlignStartVertical, "Align to top", { alignItems: "flex-start" }],
          [AlignCenterVertical, "Align to middle", { alignItems: "center" }],
          [AlignEndVertical, "Align to bottom", { alignItems: "flex-end" }],
          [AlignHorizontalJustifyCenter, "Distribute horizontally", { justifyContent: "space-between" }],
          [AlignVerticalJustifyCenter, "Distribute vertically", { justifyContent: "space-between" }],
        ] as const).map(([Glyph, label, patch]) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            title={label}
            onClick={() => Object.entries(patch).forEach(([k, v]) => onStyle(k, v as string))}
            className="flex h-[26px] flex-1 items-center justify-center rounded-[6px] text-[var(--c-neutral-35)] transition-colors hover:bg-[var(--c-neutral-11)] hover:text-white"
          ><Glyph size={15} strokeWidth={1.5} /></button>
        ))}
      </div>

      <div className="flex-none border-b border-[color:var(--line-1)] px-2 py-1.5">
        <div className="flex items-center gap-1">
          <FooterButton icon="up" label="Move up" onClick={() => onMove(-1)} disabled={isPage} />
          <FooterButton icon="down" label="Move down" onClick={() => onMove(1)} disabled={isPage} />
          <FooterButton icon="copy" label="Duplicate" onClick={onDuplicate} disabled={isPage} />
          {onGroup && (
            <button
              type="button"
              onClick={onGroup}
              disabled={!canGroup}
              title="Group the selected blocks into one container"
              aria-label="Group"
              className="flex h-[26px] items-center gap-1 rounded-[5px] border border-transparent px-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)] transition-colors duration-[var(--motion-hover)] hover:border-[color:var(--line-2)] hover:bg-[var(--bg-3)] hover:text-[color:var(--fg-1)] disabled:pointer-events-none disabled:opacity-30"
            >
              <Icon name="components" size={13} />
            </button>
          )}
          <FooterButton icon="trash" label="Delete" onClick={onDelete} disabled={isPage} danger />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {editing && !many && !isPage ? (
          // While the caret is in the block, the panel is the type around that caret and nothing
          // else: no second copy of the words, no size, layout or colour competing with them.
          <Section title="Typography" count={TYPE_FIELDS.length}>
            <FieldList id="typography" specs={TYPE_FIELDS} read={styleOf} onChange={onStyle} />
            <p className="px-3 pb-2 pt-1 text-[length:var(--text-xs)] leading-snug text-[color:var(--fg-4)]">
              Escape finishes writing and keeps the block selected. One undo takes back the whole session.
            </p>
          </Section>
        ) : null}

        {!editing && isPage && (
          <>
            <Section title="Page" defaultOpen>
              <AutoField spec={{ kind: "text", key: "view", label: "Name" }} value={propOf("view").value || pageName || ""} onChange={onProp} />
              {/* A page paints nothing and fills its frame, so those are the values it shows. */}
              <AutoField spec={S.background} value={styleOf("background").value || "transparent"} onChange={onStyle} />
              <AutoField spec={S.width} value={styleOf("width").value || "100%"} onChange={onStyle} />
            </Section>
            <p className="px-3 pb-3 pt-1 text-[length:var(--text-xs)] leading-snug text-[color:var(--fg-4)]">
              Nothing is selected, so these are the page&rsquo;s own settings. Pick a block on the canvas to change that block.
            </p>
          </>
        )}

        {!editing && !isPage && !many && contentFields.length > 0 && (
          <Section title="Content" count={contentFields.length}>
            <FieldList id="content" specs={contentFields} read={propOf} onChange={onProp} />
          </Section>
        )}

        {!editing && !isPage && (
          <Section title="Styles" count={appearanceFields.length}>
            <FieldList id="appearance" specs={appearanceFields} read={styleOf} onChange={onStyle} />
          </Section>
        )}

        {!editing && !isPage && (
          <Section title="Position" defaultOpen>
            {SIZE_FIELDS.map((spec) => {
              const { value, mixed } = styleOf(spec.key);
              return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
            })}
          </Section>
        )}

        {!editing && !isPage && !many && (
          <Section title="Layout" defaultOpen={isContainer}>
            <AutoField spec={S.display} value={display} mixed={styleOf("display").mixed} onChange={onStyle} />
            {display === "flex" && [S.direction, S.alignItems, S.justifyContent, S.gap].map((spec) => {
              const { value, mixed } = styleOf(spec.key);
              return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
            })}
            {display === "grid" && [S.columns, S.gap].map((spec) => {
              const { value, mixed } = styleOf(spec.key);
              return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
            })}
          </Section>
        )}

        {!editing && !isPage && (
          <Section title="Advanced" defaultOpen={false}>
            {ADVANCED_FIELDS.map((spec) => {
              const { value, mixed } = styleOf(spec.key);
              return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
            })}
          </Section>
        )}
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the properties panel"
        onPointerDown={onResizeStart}
        className="absolute -left-[3px] top-0 z-10 h-full w-[6px] cursor-col-resize hover:bg-[var(--border)]"
      />
    </aside>
  );
}
