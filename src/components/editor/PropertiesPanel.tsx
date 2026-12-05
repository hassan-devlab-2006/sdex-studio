"use client";

import { useState } from "react";
import { CharacterStudio } from "./CharacterStudio";
import { CHARACTER_DEFAULTS } from "@/lib/ast/character";
import type { ForgeNode } from "@/lib/ast/types";
import { ELEMENTS } from "@/lib/ast/registry";
import { FONTS } from "@/lib/ast/fonts";
import { Icon } from "./Icon";

const inputClass =
  "h-[30px] w-full rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-2 font-mono text-[length:var(--text-sm)] text-[#dcdce3] outline-none focus:border-[color:var(--line-2)]";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center gap-2">
      <div className="w-[84px] flex-none whitespace-nowrap text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{label}</div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const isHex = /^#[0-9a-f]{6}$/i.test(value);
  return (
    <Field label={label}>
      <div className="flex h-[30px] items-center gap-2 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-1.5">
        <label
          className="relative block h-[16px] w-[16px] shrink-0 cursor-pointer overflow-hidden rounded-[3px] border border-[#34343d]"
          style={{ background: isHex ? value : "var(--bg-0)" }}
        >
          <input
            type="color"
            value={isHex ? value : "var(--bg-0)"}
            onChange={(event) => onChange(event.target.value.toUpperCase())}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label={label}
          />
        </label>
        <input
          aria-label={`${label} value`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full bg-transparent font-mono text-[length:var(--text-sm)] text-[#dcdce3] outline-none"
        />
      </div>
    </Field>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-[30px] w-full appearance-none rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-2 text-[length:var(--text-sm)] text-[#dcdce3] outline-none focus:border-[color:var(--line-2)]"
      >
        {options.map((option) => (
          <option key={option || "__empty"} value={option} className="bg-[var(--bg-2)]">{option || "Default"}</option>
        ))}
      </select>
    </Field>
  );
}

function FontField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const known = FONTS.some((font) => font.stack === value);
  return (
    <Field label="Font">
      <select
        aria-label="Font"
        data-testid="pp-font"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-[30px] w-full appearance-none rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-2 text-[length:var(--text-sm)] text-[#dcdce3] outline-none focus:border-[color:var(--line-2)]"
      >
        <option value="" className="bg-[var(--bg-2)]">Theme font</option>
        {FONTS.map((font) => (
          <option key={font.id} value={font.stack} style={{ fontFamily: font.stack }} className="bg-[var(--bg-2)]">
            {font.label}
          </option>
        ))}
        {value && !known && <option value={value} className="bg-[var(--bg-2)]">Custom</option>}
      </select>
    </Field>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={inputClass}
      />
    </Field>
  );
}

/** Split a CSS length into its number and its unit, so a stepper can work on the number. */
function parseLength(value: string): { n: number | null; unit: string } {
  const m = /^\s*(-?[\d.]+)\s*([a-z%]*)\s*$/i.exec(value ?? "");
  if (!m) return { n: null, unit: "" };
  const n = Number(m[1]);
  return { n: Number.isFinite(n) ? n : null, unit: m[2] };
}

/**
 * A real number control: step buttons, arrow keys, and a unit that survives stepping.
 * Typing still accepts anything CSS accepts ("auto", "100%"), because someone who knows the
 * value should never have to fight the widget.
 */
function NumberField({
  label,
  value,
  onChange,
  placeholder,
  step = 1,
  min,
  max,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  const { n, unit } = parseLength(value);
  // The unit is drawn as a suffix, so the field itself shows only the number: "30px" would
  // otherwise read as "30px px".
  const shown = n === null ? value : String(n);
  const commit = (next: number) => {
    let v = next;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    const rounded = Math.round(v * 1000) / 1000;
    onChange(`${rounded}${unit || suffix || "px"}`);
  };
  const bump = (dir: 1 | -1, mult = 1) => commit((n ?? 0) + dir * step * mult);
  const btn =
    "flex h-[30px] w-[26px] flex-none items-center justify-center text-[length:var(--text-lg)] text-[color:var(--fg-3)] hover:bg-[var(--bg-4)] hover:text-[color:var(--fg-1)] disabled:opacity-30";
  return (
    <Field label={label}>
      <div className="flex h-[30px] items-stretch overflow-hidden rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] focus-within:border-[color:var(--line-3)]">
        <button type="button" aria-label={`Decrease ${label}`} tabIndex={-1} onClick={() => bump(-1)} className={`${btn} border-r border-[color:var(--line-1)]`}>−</button>
        <div className="relative flex min-w-0 flex-1 items-center">
          <input
            aria-label={label}
            inputMode="decimal"
            value={shown}
            placeholder={placeholder}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                event.preventDefault();
                bump(event.key === "ArrowUp" ? 1 : -1, event.shiftKey ? 10 : event.altKey ? 0.1 : 1);
              }
            }}
            className="w-full bg-transparent px-1.5 text-center font-mono text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none placeholder:text-[color:var(--fg-4)]"
          />
          {unit && <span className="pointer-events-none absolute right-1 font-mono text-[length:var(--text-xs)] text-[color:var(--fg-4)]">{unit}</span>}
        </div>
        <button type="button" aria-label={`Increase ${label}`} tabIndex={-1} onClick={() => bump(1)} className={`${btn} border-l border-[color:var(--line-1)]`}>+</button>
      </div>
    </Field>
  );
}

/** Two to four choices that fit on one row read faster as buttons than as a dropdown. */
function SegmentField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <div className="flex h-[30px] items-stretch gap-0.5 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-0.5">
        {options.map((o) => {
          const active = value === o.value;
          return (
            <button
              key={o.value || "__empty"}
              type="button"
              aria-pressed={active}
              aria-label={`${label}: ${o.label}`}
              title={o.label}
              onClick={() => onChange(o.value)}
              className={`flex min-w-0 flex-1 items-center justify-center rounded-[3px] text-[length:var(--text-sm)] ${active ? "bg-[var(--bg-5)] font-medium text-[color:var(--fg-1)] shadow-[inset_0_0_0_1px_var(--line-3)]" : "text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </Field>
  );
}

/** A slider for values that are a proportion rather than a length. */
function SliderField({
  label,
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.05,
  fallback = 1,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: number;
  fallback?: number;
}) {
  const n = Number(value);
  const v = Number.isFinite(n) && value.trim() !== "" ? n : fallback;
  return (
    <Field label={label}>
      <div className="flex h-[30px] items-center gap-2">
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={v}
          onChange={(event) => onChange(String(Math.round(Number(event.target.value) * 100) / 100))}
          className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-[var(--bg-5)] accent-[var(--accent)]"
        />
        <span className="w-[34px] flex-none text-right font-mono text-[length:var(--text-sm)] text-[color:var(--fg-2)]">{Math.round(v * 100)}%</span>
      </div>
    </Field>
  );
}

function Group({
  title,
  hint,
  children,
  defaultOpen = true,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-[color:var(--bg-4)] last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-[34px] w-full items-center gap-1.5 px-3 text-left hover:bg-[var(--bg-2)]"
      >
        <span className="w-[8px] text-[7px] text-[#7c7c88]">{open ? "▾" : "▸"}</span>
        <span className="text-[length:var(--text-xs)] font-semibold uppercase tracking-[0.1em] text-[color:var(--fg-3)]">{title}</span>
        {hint && <span className="ml-auto truncate font-mono text-[length:var(--text-xs)] text-[#6f6f7a]">{hint}</span>}
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </section>
  );
}

export function PropertiesPanel({
  width = 300,
  onResizeStart,
  node,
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
  onStyle: (key: string, value: string) => void;
  onProp: (key: string, value: string) => void;
  onName: (value: string) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onMove: (direction: -1 | 1) => void;
  selectionLabel?: string;
}) {
  const isPage = node?.type === "Page";
  const isChar = node?.type === "Character";
  const propFields = node ? ELEMENTS[node.type]?.propFields ?? [] : [];
  const hasText = !!node && typeof node.props.text === "string";
  const display = node?.style.display ?? "";

  return (
    <aside aria-label="Properties" className="relative flex min-w-0 flex-col border-l border-[color:var(--line-2)] bg-[var(--bg-2)]" style={{ width }}>
      <div className="flex h-9 flex-none items-center gap-2 border-b border-[color:var(--line-2)] bg-[var(--bg-1)] px-3" data-testid="panel-header">
        <span className="forge-label">Properties</span>
        <span className="rounded-full bg-[var(--bg-3)] px-1.5 py-[1px] text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{selectionLabel ?? (node ? node.type.toLowerCase() : "page")}</span>
      </div>

      {node ? (
        <div className="mx-3 mt-2.5 flex flex-none items-center gap-2 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-2 py-2">
          <div className="flex h-[20px] w-[20px] flex-none items-center justify-center rounded-[var(--radius-sm)] border border-[#34343d] text-[#9a9aa5]">
            <Icon name={ELEMENTS[node.type]?.icon ?? "box"} size={14} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[length:var(--text-sm)] font-medium text-[color:var(--fg-1)]">{node.name}</div>
            <div className="truncate font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.type.toLowerCase()} · {node.children.length} inside</div>
          </div>
          <span className="font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.id.slice(-6)}</span>
        </div>
      ) : (
        <p className="mx-3 mt-2.5 flex-none rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-2.5 py-2 text-[length:var(--text-sm)] leading-snug text-[color:var(--fg-3)]">
          Nothing selected. These settings apply to the page until you pick an element.
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {node && propFields.length > 0 && (
          <Group title="Content" hint={`${propFields.length} field${propFields.length === 1 ? "" : "s"}`}>
            {isPage && (
              <TextField label="Name" value={node.name} onChange={onName} />
            )}
            {propFields.map((field) => {
              const value = node.props[field.key] ?? "";
              if (field.kind === "select") {
                return (
                  <SelectField
                    key={field.key}
                    label={field.label}
                    value={value}
                    options={field.options ?? []}
                    onChange={(v) => onProp(field.key, v)}
                  />
                );
              }
              if (field.kind === "textarea") {
                return (
                  <div key={field.key} className="mb-1.5">
                    <div className="mb-1 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{field.label}</div>
                    <textarea
                      value={value}
                      onChange={(event) => onProp(field.key, event.target.value)}
                      rows={3}
                      className="w-full resize-none rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-2 py-1.5 text-[length:var(--text-sm)] leading-relaxed text-[#dcdce3] outline-none focus:border-[color:var(--line-2)]"
                    />
                  </div>
                );
              }
              return <TextField key={field.key} label={field.label} value={value} onChange={(v) => onProp(field.key, v)} />;
            })}
          </Group>
        )}

        {isChar && node && (
          <Group title="Character">
            <p className="mb-2 rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] bg-[var(--bg-2)] px-2 py-1.5 text-[length:var(--text-xs)] leading-snug text-[color:var(--fg-3)]">
              Look, outfit and animation. Size and spacing are under Layout.
            </p>
            <CharacterStudio props={{ ...CHARACTER_DEFAULTS, ...node.props }} onProp={onProp} seed={node.id} />
          </Group>
        )}

        {node && (
          <>
            <Group title="Size & layout">
              <NumberField label="Width" value={node.style.width ?? ""} onChange={(v) => onStyle("width", v)} placeholder="auto" step={4} />
              <NumberField label="Height" value={node.style.height ?? ""} onChange={(v) => onStyle("height", v)} placeholder="auto" step={4} />
              <SegmentField label="Layout" value={node.style.display ?? ""} options={[{ value: "block", label: "Block" }, { value: "flex", label: "Flex" }, { value: "grid", label: "Grid" }, { value: "", label: "Auto" }]} onChange={(v) => onStyle("display", v)} />
              {display === "flex" && (
                <>
                  <SelectField label="Flow" value={node.style.flexDirection ?? ""} options={["", "row", "column"]} onChange={(v) => onStyle("flexDirection", v)} />
                  <SelectField label="Align items" value={node.style.alignItems ?? ""} options={["", "start", "center", "end", "stretch"]} onChange={(v) => onStyle("alignItems", v)} />
                  <SelectField label="Spread" value={node.style.justifyContent ?? ""} options={["", "start", "center", "end", "between"]} onChange={(v) => onStyle("justifyContent", v)} />
                </>
              )}
              {display === "grid" && (
                <SelectField label="Columns" value={node.style.gridColumns ?? ""} options={["", "1", "2", "3", "4", "5", "6"]} onChange={(v) => onStyle("gridColumns", v)} />
              )}
              {(display === "flex" || display === "grid") && (
                <NumberField label="Gap" value={node.style.gap ?? ""} onChange={(v) => onStyle("gap", v)} placeholder="0" step={2} />
              )}
            </Group>

            <Group title="Spacing">
              <NumberField label="Inner space" value={node.style.padding ?? ""} onChange={(v) => onStyle("padding", v)} placeholder="0" step={2} />
              <NumberField label="Outer space" value={node.style.margin ?? ""} onChange={(v) => onStyle("margin", v)} placeholder="0" step={2} />
            </Group>

            {hasText && <Group title="Typography">
              <FontField value={node.style.fontFamily ?? ""} onChange={(v) => onStyle("fontFamily", v)} />
              <NumberField label="Size" value={node.style.fontSize ?? ""} onChange={(v) => onStyle("fontSize", v)} placeholder="13" step={1} />
              <SelectField label="Weight" value={node.style.fontWeight ?? ""} options={["", "400", "500", "550", "600", "700"]} onChange={(v) => onStyle("fontWeight", v)} />
              <NumberField label="Line height" value={node.style.lineHeight ?? ""} onChange={(v) => onStyle("lineHeight", v)} placeholder="1.5" step={0.1} suffix="" />
              <NumberField label="Letter spacing" value={node.style.letterSpacing ?? ""} onChange={(v) => onStyle("letterSpacing", v)} placeholder="0" step={0.5} />
              <SegmentField label="Align" value={node.style.textAlign ?? ""} options={[{ value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }]} onChange={(v) => onStyle("textAlign", v)} />
            </Group>}

            <Group title="Colors & background">
              <ColorField label="Background" value={node.style.background ?? ""} onChange={(v) => onStyle("background", v)} />
              <ColorField label="Text" value={node.style.color ?? ""} onChange={(v) => onStyle("color", v)} />
              <ColorField label="Border" value={node.style.borderColor ?? ""} onChange={(v) => onStyle("borderColor", v)} />
              <NumberField label="Border width" value={node.style.borderWidth ?? ""} onChange={(v) => onStyle("borderWidth", v)} placeholder="0" step={1} />
            </Group>

            <Group title="Effects">
              <NumberField label="Corner roundness" value={node.style.borderRadius ?? ""} onChange={(v) => onStyle("borderRadius", v)} placeholder="0" step={2} />
              <SliderField label="Opacity" value={node.style.opacity ?? ""} onChange={(v) => onStyle("opacity", v)} />
              <SelectField
                label="Shadow"
                value={node.style.boxShadow ?? ""}
                options={["", "0 8px 24px rgba(0,0,0,0.35)", "0 24px 60px rgba(0,0,0,0.55)"]}
                onChange={(v) => onStyle("boxShadow", v)}
              />
            </Group>

            <Group title="Advanced" defaultOpen={false} hint={node.id.slice(-6)}>
              <Field label="ID">
                <div className="truncate font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.id}</div>
              </Field>
              <Field label="Type">
                <div className="font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.type}</div>
              </Field>
              <Field label="Items inside">
                <div className="font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.children.length}</div>
              </Field>
              <pre className="mt-2 max-h-[260px] overflow-auto rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-2 font-mono text-[9.5px] leading-relaxed text-[#9a9aa5]">
                {JSON.stringify({ ...node, children: `[${node.children.length} children]` }, null, 2)}
              </pre>
            </Group>
          </>
        )}
      </div>

      <div className="flex-none border-t border-[color:var(--line-1)] p-2.5">
        <div className="flex gap-1.5">
          <button
            onClick={() => onMove(-1)}
            className="flex h-[28px] flex-1 items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[#34343d] hover:text-[color:var(--fg-1)]"
          >
            <Icon name="up" size={14} /> Up
          </button>
          <button
            onClick={() => onMove(1)}
            className="flex h-[28px] flex-1 items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[#34343d] hover:text-[color:var(--fg-1)]"
          >
            <Icon name="down" size={14} /> Down
          </button>
          <button
            onClick={onDuplicate}
            className="flex h-[28px] flex-1 items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[#34343d] hover:text-[color:var(--fg-1)]"
          >
            <Icon name="copy" size={14} /> Copy
          </button>
          <button
            onClick={onDelete}
            disabled={!node || node.type === "Page"}
            className="flex h-[28px] w-[32px] items-center justify-center rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] text-[color:var(--fg-2)] hover:border-[#4a2a2a] hover:text-[#e8a5a5] disabled:opacity-30"
            aria-label="Delete component"
          >
            <Icon name="trash" size={14} />
          </button>
        </div>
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
