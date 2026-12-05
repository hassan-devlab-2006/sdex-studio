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

const LAYOUT_FIELDS: FieldSpec[] = [S.width, S.height, S.display];
const SPACING_FIELDS: FieldSpec[] = [S.padding, S.margin];
const TYPE_FIELDS: FieldSpec[] = [S.font, S.fontSize, S.fontWeight, S.lineHeight, S.letterSpacing, S.textAlign];
const COLOR_FIELDS: FieldSpec[] = [S.background, S.color, S.borderColor, S.borderWidth];
const EFFECT_FIELDS: FieldSpec[] = [S.radius, S.opacity, S.shadow];

type Values = { value: string; mixed: boolean };

function readValues(list: ForgeNode[], pick: (node: ForgeNode) => string | undefined): Values {
  const values = list.map((node) => pick(node) ?? "");
  const first = values[0] ?? "";
  return { value: first, mixed: values.some((value) => value !== first) };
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
    <section className="border-b border-[color:var(--line-1)]/70 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="group/head sticky top-0 z-[1] flex h-[27px] w-full items-center gap-1.5 bg-[var(--bg-2)]/95 px-3 text-left backdrop-blur-sm"
      >
        <Icon name={open ? "down" : "chevron"} size={9} className="flex-none text-[color:var(--fg-4)] group-hover/head:text-[color:var(--fg-3)]" />
        <span className="text-[length:var(--text-micro)] font-semibold uppercase tracking-[0.13em] text-[color:var(--fg-3)]">{title}</span>
        {count !== undefined && count > 0 && (
          <span className="ml-auto font-mono text-[length:var(--text-xs)] text-[color:var(--fg-4)]">{count}</span>
        )}
      </button>
      {open && <div className="px-3 pb-2.5 pt-0.5">{children}</div>}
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
      className={`flex h-[26px] flex-1 items-center justify-center gap-1.5 rounded-[5px] border border-transparent text-[length:var(--text-xs)] text-[color:var(--fg-3)] transition-colors duration-150 hover:border-[color:var(--line-2)] hover:bg-[var(--bg-3)] hover:text-[color:var(--fg-1)] disabled:pointer-events-none disabled:opacity-30 ${
        danger ? "hover:border-[#4a2a2a] hover:bg-[#2a1c1e] hover:text-[#e8a5a5]" : ""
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
  selectionLabel,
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
  selectionLabel?: string;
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
  const meta = many
    ? "changes apply to all of them"
    : node
      ? `${node.type.toLowerCase()} · ${node.children.length} inside`
      : "nothing selected";

  return (
    <aside
      aria-label="Properties"
      className="relative flex min-w-0 flex-col border-l border-[color:var(--line-2)] bg-[var(--bg-2)]"
      style={{ width }}
    >
      <div className="flex h-9 flex-none items-center gap-2 border-b border-[color:var(--line-2)] bg-[var(--bg-1)] px-3" data-testid="panel-header">
        <span className="forge-label">Properties</span>
        <span className="ml-auto rounded-full bg-[var(--bg-3)] px-1.5 py-[1px] font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
          {selectionLabel ?? (many ? `${list.length} selected` : node ? node.type.toLowerCase() : "page")}
        </span>
      </div>

      <div className="flex flex-none items-center gap-2 border-b border-[color:var(--line-1)] px-3 py-2">
        <div
          className={`flex h-[26px] w-[26px] flex-none items-center justify-center rounded-[6px] border ${
            many ? "border-[color:var(--accent)]/40 bg-[color:var(--accent)]/10 text-[color:var(--accent)]" : "border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-2)]"
          }`}
        >
          <Icon name={many ? "layers" : node ? ELEMENTS[node.type]?.icon ?? "box" : "page"} size={14} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[length:var(--text-sm)] font-medium leading-tight text-[color:var(--fg-1)]">{heading}</div>
          <div className="truncate text-[length:var(--text-xs)] leading-tight text-[color:var(--fg-4)]">{meta}</div>
        </div>
        {!many && node && (
          <span className="flex-none font-mono text-[length:var(--text-xs)] text-[color:var(--fg-4)]">{node.id.slice(-5)}</span>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {(contentFields.length > 0 || isPage) && (
          <Section title="Content" count={contentFields.length}>
            {isPage && (
              <Row label="Name">
                <input
                  aria-label="Name"
                  value={node?.name ?? ""}
                  onChange={(event) => onName(event.target.value)}
                  className="h-[26px] w-full rounded-[5px] border border-[color:var(--line-1)] bg-[var(--bg-1)] px-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none transition-colors duration-150 hover:border-[#3a3a44] focus:border-[color:var(--accent)]"
                />
              </Row>
            )}
            {contentFields.map((spec) => {
              const { value, mixed } = propOf(spec.key);
              return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onProp} />;
            })}
          </Section>
        )}

        {isChar && node && (
          <Section title="Character">
            <CharacterStudio props={{ ...CHARACTER_DEFAULTS, ...node.props }} onProp={onProp} seed={node.id} />
          </Section>
        )}

        <Section title="Layout">
          {[S.width, S.height].map((spec) => {
            const { value, mixed } = styleOf(spec.key);
            return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
          })}
          {LAYOUT_FIELDS.slice(2).map((spec) => {
            const { value, mixed } = styleOf(spec.key);
            return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
          })}
          {display === "flex" && (
            <>
              {[S.direction, S.alignItems, S.justifyContent].map((spec) => {
                const { value, mixed } = styleOf(spec.key);
                return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
              })}
            </>
          )}
          {display === "grid" && (
            <>
              {[S.columns, S.gap].map((spec) => {
                const { value, mixed } = styleOf(spec.key);
                return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
              })}
            </>
          )}
          {display === "flex" && (
            <AutoField spec={S.gap} value={styleOf("gap").value} mixed={styleOf("gap").mixed} onChange={onStyle} />
          )}
        </Section>

        <Section title="Spacing">
          {SPACING_FIELDS.map((spec) => {
            const { value, mixed } = styleOf(spec.key);
            return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
          })}
        </Section>

        {(hasText || many) && (
          <Section title="Typography">
            {TYPE_FIELDS.map((spec) => {
              const { value, mixed } = styleOf(spec.key);
              return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
            })}
          </Section>
        )}

        <Section title="Colors">
          {COLOR_FIELDS.map((spec) => {
            const { value, mixed } = styleOf(spec.key);
            return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
          })}
        </Section>

        <Section title="Effects">
          {EFFECT_FIELDS.map((spec) => {
            const { value, mixed } = styleOf(spec.key);
            return <AutoField key={spec.key} spec={spec} value={value} mixed={mixed} onChange={onStyle} />;
          })}
        </Section>

        {node && !many && (
          <Section title="This block" defaultOpen={false}>
            <Row label="ID">
              <div className="truncate font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.id}</div>
            </Row>
            <Row label="Type">
              <div className="font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.type}</div>
            </Row>
            <Row label="Inside">
              <div className="font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.children.length}</div>
            </Row>
          </Section>
        )}
      </div>

      <div className="flex flex-none items-center gap-1 border-t border-[color:var(--line-1)] bg-[var(--bg-1)] px-2 py-1.5">
        <FooterButton icon="up" label="Move up" onClick={() => onMove(-1)} />
        <FooterButton icon="down" label="Move down" onClick={() => onMove(1)} />
        <FooterButton icon="copy" label="Duplicate" onClick={onDuplicate} />
        <FooterButton icon="trash" label="Delete" onClick={onDelete} disabled={!node || node.type === "Page"} danger />
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the properties panel"
        onPointerDown={onResizeStart}
        className="absolute -left-[3px] top-0 z-10 h-full w-[6px] cursor-col-resize hover:bg-[var(--accent)]/25"
      />
    </aside>
  );
}
