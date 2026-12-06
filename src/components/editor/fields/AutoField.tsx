"use client";

/**
 * One row, one control, described by data.
 *
 * This is the part worth taking from Puck's AutoField: the panel does not lay out each row by
 * hand, it hands a field descriptor to one renderer that knows every kind of control. Two things
 * come from that. The rows are consistent because they are the same component, and a row that did
 * not change can skip its own render, which is what stops a text edit from re-rendering the
 * whole panel.
 *
 * Our style values are CSS strings with their unit attached ("19px", "1.45", "auto"), so the
 * length control parses the number out, steps the number, and puts the unit back. Puck's fields
 * hold numbers and format them; the parsing is the part that had to be adapted.
 */

import { memo, useRef } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { FONTS } from "@/lib/ast/fonts";
import { normalizeLength } from "@/lib/editor/length";
import { Icon } from "../Icon";

export type Option = { value: string; label: string; icon?: string };

export type FieldSpec =
  | { kind: "text"; key: string; label: string; placeholder?: string; mono?: boolean }
  | { kind: "area"; key: string; label: string; rows?: number; placeholder?: string }
  | { kind: "length"; key: string; label: string; placeholder?: string; step?: number; min?: number; max?: number; unit?: string }
  | { kind: "unitless"; key: string; label: string; placeholder?: string; step?: number; min?: number; max?: number }
  | { kind: "color"; key: string; label: string }
  | { kind: "select"; key: string; label: string; options: Option[] }
  | { kind: "segment"; key: string; label: string; options: Option[] }
  | { kind: "slider"; key: string; label: string; min?: number; max?: number; step?: number; fallback?: number }
  | { kind: "toggle"; key: string; label: string }
  | { kind: "font"; key: string; label: string }
  | { kind: "readonly"; key: string; label: string };

/** Split a CSS length into its number and its unit, so a stepper can work on the number alone. */
export function parseLength(value: string): { n: number | null; unit: string } {
  const match = /^\s*(-?[\d.]+)\s*([a-z%]*)\s*$/i.exec(value ?? "");
  if (!match) return { n: null, unit: "" };
  const n = Number(match[1]);
  return { n: Number.isFinite(n) ? n : null, unit: match[2] };
}

const field =
  "h-[26px] w-full rounded-[5px] border border-[color:var(--line-1)] bg-[var(--bg-1)] px-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none transition-colors duration-[var(--motion-hover)] placeholder:text-[color:var(--fg-4)] hover:border-[var(--bg-hover)] focus:border-[color:var(--accent)] focus:bg-[var(--bg-0)]";

/** The label sits in its own column so every control in the panel starts on the same line. */
export function Row({ label, children, mixed }: { label: string; children: React.ReactNode; mixed?: boolean }) {
  return (
    <div className="group/row grid grid-cols-[72px_minmax(0,1fr)] items-center gap-2 py-[3px]">
      <div className="flex min-w-0 items-center gap-1 truncate text-[length:var(--text-xs)] text-[color:var(--fg-3)] group-hover/row:text-[color:var(--fg-2)]">
        <span className="truncate">{label}</span>
        {mixed && <span className="flex-none rounded-[3px] bg-[var(--bg-4)] px-1 text-[9.5px] uppercase tracking-[0.06em] text-[color:var(--fg-4)]">mix</span>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Two controls that belong together share a row: width and height, X and Y, padding and margin. */
export function Pair({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-1.5 py-[3px]">{children}</div>;
}

function LengthInput({
  value,
  onChange,
  placeholder,
  step = 1,
  min,
  max,
  unit: defaultUnit = "px",
  ariaLabel,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  ariaLabel: string;
}) {
  const { n, unit } = parseLength(value);
  const shown = n === null ? value : String(n);
  // A typed number gets its unit before it reaches the document: "100" in Size is 100px, not an
  // invalid declaration the browser drops.
  const typed = (raw: string) => onChange(normalizeLength(raw, unit || defaultUnit));
  const commit = (next: number) => {
    let v = next;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    onChange(`${Math.round(v * 1000) / 1000}${unit || defaultUnit}`);
  };
  const bump = (direction: 1 | -1, multiplier = 1) => commit((n ?? 0) + direction * step * multiplier);
  return (
    <div className="relative flex h-[26px] items-center overflow-hidden rounded-[5px] border border-[color:var(--line-1)] bg-[var(--bg-1)] transition-colors duration-[var(--motion-hover)] focus-within:border-[color:var(--accent)] hover:border-[var(--bg-hover)]">
      <input
        aria-label={ariaLabel}
        inputMode="decimal"
        value={shown}
        placeholder={placeholder}
        onChange={(event) => typed(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            bump(event.key === "ArrowUp" ? 1 : -1, event.shiftKey ? 10 : event.altKey ? 0.1 : 1);
          }
        }}
        className="min-w-0 flex-1 bg-transparent px-1.5 font-mono text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none placeholder:text-[color:var(--fg-4)]"
      />
      <span className="pointer-events-none flex-none pr-1 font-mono text-[length:var(--text-xs)] text-[color:var(--fg-4)]">{n === null ? "" : unit || defaultUnit}</span>
    </div>
  );
}

function ColorInput({ value, onChange, ariaLabel }: { value: string; onChange: (next: string) => void; ariaLabel: string }) {
  const isHex = /^#[0-9a-f]{6}$/i.test(value);
  return (
    <div className="flex h-[26px] items-center gap-1.5 rounded-[5px] border border-[color:var(--line-1)] bg-[var(--bg-1)] px-1 transition-colors duration-[var(--motion-hover)] hover:border-[var(--bg-hover)] focus-within:border-[color:var(--accent)]">
      <label
        className="relative block h-[14px] w-[14px] shrink-0 cursor-pointer overflow-hidden rounded-[3px] ring-1 ring-inset ring-white/10"
        style={{ background: isHex ? value : "transparent" }}
      >
        <input
          type="color"
          value={isHex ? value : "#000000"}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label={ariaLabel}
        />
      </label>
      <input
        aria-label={`${ariaLabel} value`}
        value={value}
        placeholder="inherit"
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent font-mono text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none placeholder:text-[color:var(--fg-4)]"
      />
    </div>
  );
}

function Control({ spec, value, onChange, mixed }: { spec: FieldSpec; value: string; onChange: (key: string, value: string) => void; mixed?: boolean }) {
  const placeholder = mixed ? "Mixed" : "placeholder" in spec ? spec.placeholder : undefined;
  const set = (next: string) => onChange(spec.key, next);
  switch (spec.kind) {
    case "text":
      return (
        <input
          aria-label={spec.label}
          value={value}
          placeholder={placeholder}
          onChange={(event) => set(event.target.value)}
          className={`${field} ${spec.mono ? "font-mono" : ""}`}
        />
      );
    case "area":
      return (
        <textarea
          aria-label={spec.label}
          value={value}
          rows={spec.rows ?? 3}
          placeholder={placeholder}
          onChange={(event) => set(event.target.value)}
          className="w-full resize-none rounded-[5px] border border-[color:var(--line-1)] bg-[var(--bg-1)] px-1.5 py-1 text-[length:var(--text-sm)] leading-relaxed text-[color:var(--fg-1)] outline-none transition-colors duration-[var(--motion-hover)] hover:border-[var(--bg-hover)] focus:border-[color:var(--accent)]"
        />
      );
    case "length":
    case "unitless":
      return (
        <LengthInput
          ariaLabel={spec.label}
          value={value}
          placeholder={placeholder}
          step={spec.step}
          min={spec.min}
          max={spec.max}
          unit={spec.kind === "length" ? spec.unit : ""}
          onChange={set}
        />
      );
    case "color":
      // A mixed colour has no swatch to show: the row says so instead of showing one block's colour.
      if (mixed) return <div className="flex h-[26px] items-center rounded-[5px] border border-dashed border-[color:var(--line-2)] px-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-4)]">Mixed</div>;
      return <ColorInput ariaLabel={spec.label} value={value} onChange={set} />;
    case "select":
      return (
        <Select value={mixed ? "__mixed" : value || "__none"} onValueChange={(next) => set(next === "__none" || next === "__mixed" ? "" : next)}>
          <SelectTrigger aria-label={spec.label} className="h-[26px] rounded-[5px] text-[length:var(--text-sm)]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {mixed && <SelectItem value="__mixed">Mixed</SelectItem>}
            {spec.options.map((option) => (
              <SelectItem key={option.value || "__empty"} value={option.value || "__none"}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    case "segment":
      return (
        <div className="flex h-[26px] items-stretch gap-[2px] rounded-[5px] border border-[color:var(--line-1)] bg-[var(--bg-1)] p-[2px]">
          {spec.options.map((option) => {
            const active = value === option.value;
            return (
              <button
                key={option.value || "__empty"}
                type="button"
                aria-pressed={active}
                aria-label={`${spec.label}: ${option.label}`}
                title={option.label}
                onClick={() => set(option.value)}
                className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-[3px] text-[length:var(--text-xs)] transition-colors duration-[var(--motion-hover)] ${
                  active
                    ? "bg-[var(--bg-4)] text-[color:var(--fg-1)] shadow-[inset_0_0_0_1px_var(--line-3)]"
                    : "text-[color:var(--fg-3)] hover:bg-[var(--bg-2)] hover:text-[color:var(--fg-2)]"
                }`}
              >
                {option.icon && <Icon name={option.icon} size={12} />}
                {option.label}
              </button>
            );
          })}
        </div>
      );
    case "slider": {
      if (mixed) return <div className="flex h-[26px] items-center rounded-[5px] border border-dashed border-[color:var(--line-2)] px-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-4)]">Mixed</div>;
      const n = Number(value);
      const v = Number.isFinite(n) && value.trim() !== "" ? n : spec.fallback ?? 1;
      return (
        <div className="flex h-[26px] items-center gap-2">
          <Slider
            aria-label={spec.label}
            className="min-w-0 flex-1"
            min={spec.min ?? 0}
            max={spec.max ?? 1}
            step={spec.step ?? 0.05}
            value={[v]}
            onValueChange={([next]) => set(String(Math.round(Number(next) * 100) / 100))}
          />
          <span className="w-[30px] flex-none text-right font-mono text-[length:var(--text-xs)] text-[color:var(--fg-2)]">{Math.round(v * 100)}</span>
        </div>
      );
    }
    case "toggle": {
      const on = value === "1" || value === "true";
      return (
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={spec.label}
          onClick={() => set(on ? "" : "1")}
          className={`relative h-[16px] w-[28px] rounded-full border transition-colors duration-[var(--motion-hover)] ${on ? "border-[color:var(--accent)] bg-[color:var(--accent)]/25" : "border-[color:var(--line-2)] bg-[var(--bg-1)]"}`}
        >
          <span
            className={`absolute top-[2px] h-[10px] w-[10px] rounded-full transition-all duration-[var(--motion-hover)] ${on ? "left-[15px] bg-[var(--accent)]" : "left-[2px] bg-[var(--fg-4)]"}`}
          />
        </button>
      );
    }
    case "font": {
      const known = FONTS.some((font) => font.stack === value);
      // A stack the list does not carry still has a name: show the family it starts with.
      const family = (value.split(",")[0] ?? "").replace(/['"]/g, "").trim();
      return (
        <select
          aria-label={spec.label}
          data-testid="pp-font"
          value={value}
          onChange={(event) => set(event.target.value)}
          className={`${field} appearance-none`}
        >
          <option value="" className="bg-[var(--bg-2)]">Theme font</option>
          {FONTS.map((font) => (
            <option key={font.id} value={font.stack} style={{ fontFamily: font.stack }} className="bg-[var(--bg-2)]">
              {font.label}
            </option>
          ))}
          {value && !known && family && <option value={value} className="bg-[var(--bg-2)]">{family}</option>}
        </select>
      );
    }
    case "readonly":
      return <div className="truncate py-[3px] font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{value}</div>;
  }
}

/**
 * A row that only re-renders when its own value, its own spec or the mixed flag changes.
 *
 * The handler is kept in a ref so an inline closure from the parent does not defeat the memo:
 * the value is what the row draws, and the value is what it is compared on.
 */
export const AutoField = memo(
  function AutoField({
    spec,
    value,
    onChange,
    mixed,
    unit,
  }: {
    spec: FieldSpec;
    value: string;
    onChange: (key: string, value: string) => void;
    mixed?: boolean;
    unit?: string;
  }) {
    const handler = useRef(onChange);
    handler.current = onChange;
    const stable = useRef((key: string, next: string) => handler.current(key, next)).current;
    // A mixed selection shows no value: one block's value in the box reads as if it applied to all.
    const shown = mixed ? "" : value;
    return (
      <Row label={spec.label} mixed={mixed}>
        {unit ? (
          <div className="flex items-center gap-1.5">
            <div className="min-w-0 flex-1">
              <Control spec={spec} value={shown} onChange={stable} mixed={mixed} />
            </div>
            <span className="flex-none font-mono text-[length:var(--text-xs)] text-[color:var(--fg-4)]">{unit}</span>
          </div>
        ) : (
          <Control spec={spec} value={shown} onChange={stable} mixed={mixed} />
        )}
      </Row>
    );
  },
  (a, b) => a.spec === b.spec && a.value === b.value && a.mixed === b.mixed && a.unit === b.unit,
);
