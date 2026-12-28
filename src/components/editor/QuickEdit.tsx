"use client";

import { useEffect, useRef, useState } from "react";
import type { ForgeNode } from "@/lib/ast/types";
import { FONTS } from "@/lib/ast/fonts";
import { Icon } from "./Icon";
import * as DialogPrimitive from "@radix-ui/react-dialog";

const SWATCHES = ["var(--text-primary)", "var(--fg-1)", "var(--text-secondary)", "#1f1f22", "var(--bg-0)", "var(--c-red-5)", "#F97316", "#EAB308", "var(--success)", "var(--accent)", "#3B82F6", "#6366F1", "#A855F7", "#EC4899"];
const hex6 = (v: string | undefined) => (v && /^#[0-9a-f]{6}$/i.test(v) ? v : "var(--bg-0)");

export type QuickEditProps = {
  node: ForgeNode;
  parent: ForgeNode | null;
  projectColors: string[];
  onStyle: (key: string, value: string, deep: boolean) => void;
  onName: (v: string) => void;
  onProp: (key: string, v: string) => void;
  onMoveElement: (d: -1 | 1) => void;
  onMoveGroup: (d: -1 | 1) => void;
  onSelectParent: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
  mobile?: boolean;
};

type Pos = { left: number; top: number; maxH: number } | null;

function ColorRow({ label, value, colors, onPick, allowClear }: { label: string; value: string; colors: string[]; onPick: (v: string) => void; allowClear?: boolean }) {
  return (
    <div className="mb-2">
      <div className="mb-1 flex items-center justify-between text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
        <span>{label}</span>
        <span className="font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{value || "none"}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <label className="relative block h-[20px] w-[20px] cursor-pointer overflow-hidden rounded-full border border-[color:var(--line-2)]" style={{ background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }} title="Custom color">
          <input type="color" aria-label={`${label} custom`} value={hex6(value)} onChange={(e) => onPick(e.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        {allowClear && (
          <button type="button" onClick={() => onPick("")} title="No color" className="flex h-[20px] w-[20px] items-center justify-center rounded-full border border-[color:var(--line-2)] text-[length:var(--text-xs)] text-[color:var(--fg-3)] hover:text-white">⌀</button>
        )}
        {colors.map((c) => (
          <button type="button" key={c} onClick={() => onPick(c)} title={c} aria-label={`${label} ${c}`} className="h-[20px] w-[20px] rounded-full border" style={{ background: c, borderColor: value && value.toUpperCase() === c ? "var(--text-primary)" : "var(--line-2)", boxShadow: value && value.toUpperCase() === c ? "0 0 0 1px var(--text-primary)" : "none" }} />
        ))}
      </div>
    </div>
  );
}

export function QuickEdit(p: QuickEditProps) {
  const { node, parent } = p;
  const [pos, setPos] = useState<Pos>(null);
  const [deep, setDeep] = useState(true);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const [manual, setManual] = useState<{ left: number; top: number } | null>(null);
  const hasChildren = node.children.length > 0;
  const hasText = typeof node.props.text === "string";
  const isMedia = node.type === "Image" || node.type === "Divider";
  const canMove = node.type !== "Page";

  useEffect(() => { setManual(null); }, [node.id]);

  useEffect(() => {
    function measure() {
      const el = document.querySelector(`[data-forge-id="${node.id}"]`) as HTMLElement | null;
      if (!el) return; // transient: keep the last place so the panel never blinks away
      const r = el.getBoundingClientRect();
      const W = 316, vh = window.innerHeight, vw = window.innerWidth;
      const visible = r.bottom > 60 && r.top < vh - 40 && r.right > 0 && r.left < vw;
      if (!visible) return;
      const below = vh - Math.min(r.bottom, vh) - 12;
      const above = Math.max(r.top, 60) - 60 - 8;
      let top: number, maxH: number;
      if (below >= 380 || below >= above) { top = Math.min(Math.max(r.bottom + 8, 60), vh - 160); maxH = vh - top - 12; }
      else { maxH = Math.min(above, 560); top = Math.max(60, Math.max(r.top, 60) - 8 - maxH); }
      let left = Math.min(Math.max(r.left, 8), vw - W - 8);
      // keep clear of the right properties panel when the element is wide
      setPos((prev) => (prev && prev.left === left && prev.top === top && prev.maxH === maxH ? prev : { left, top, maxH: Math.max(maxH, 220) }));
    }
    measure();
    const id = window.setInterval(measure, 150);
    window.addEventListener("resize", measure);
    return () => { window.clearInterval(id); window.removeEventListener("resize", measure); };
  }, [node.id]);

  useEffect(() => {
    function key(e: KeyboardEvent) { if (e.key === "Escape") p.onClose(); }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [p]);

  if (!pos && !p.mobile) return null;
  const left = manual?.left ?? pos?.left ?? 0, top = manual?.top ?? pos?.top ?? 0;
  const projectCols = p.projectColors.slice(0, 8);
  const palette = Array.from(new Set([...projectCols.map((c) => c.toUpperCase()), ...SWATCHES])).slice(0, 16);
  const fontValue = FONTS.find((f) => f.stack === node.style.fontFamily)?.stack ?? (node.style.fontFamily ? "custom" : "");
  const size = parseFloat(node.style.fontSize || "") || 14;
  const bold = parseInt(node.style.fontWeight || "400", 10) >= 600;

  return (
    <DialogPrimitive.Root open modal={false} onOpenChange={(next) => { if (!next) p.onClose(); }}>
      <DialogPrimitive.Portal>
    <DialogPrimitive.Content
      ref={boxRef}
      data-testid="quick-edit"
      onOpenAutoFocus={(event) => event.preventDefault()}
      onInteractOutside={(event) => event.preventDefault()}
      onClick={(e) => e.stopPropagation()}
      className={`fixed z-40 overflow-y-auto border border-[var(--bg-hover)] bg-[var(--bg-2)] p-3 text-[var(--text-primary)] shadow-2xl focus:outline-none ${p.mobile ? "inset-x-0 bottom-[56px] max-h-[58vh] rounded-t-[14px]" : "w-[316px] rounded-[var(--radius-lg)] bg-[var(--bg-2)]/95 backdrop-blur"}`}
      style={p.mobile ? undefined : { left, top, maxHeight: pos?.maxH }}
    >
      <DialogPrimitive.Title className="sr-only">Edit {node.name}</DialogPrimitive.Title>
      <DialogPrimitive.Description className="sr-only">
        Rename this element, change its text and colours, move it, or pick its parent group, without leaving the canvas. Escape closes this panel.
      </DialogPrimitive.Description>
      <div
        className="mb-2 flex cursor-move items-center gap-2"
        onPointerDown={(e) => { if ((e.target as HTMLElement).closest("input,button")) return; drag.current = { dx: e.clientX - left, dy: e.clientY - top }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current) setManual({ left: e.clientX - drag.current.dx, top: e.clientY - drag.current.dy }); }}
        onPointerUp={() => { drag.current = null; }}
      >
        <input aria-label="Element name" data-testid="qe-name" value={node.name} onChange={(e) => p.onName(e.target.value)} className="h-[28px] min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-2 text-[length:var(--text-sm)] font-medium text-[color:var(--fg-1)] outline-none focus:border-[var(--bg-hover)]" />
        <span className="rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] px-1.5 py-0.5 font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.type}</span>
        <button type="button" onClick={p.onClose} aria-label="Close quick edit" className="flex h-[22px] w-[22px] items-center justify-center rounded-[var(--radius-sm)] text-[color:var(--fg-3)] hover:bg-[var(--bg-3)] hover:text-white">✕</button>
      </div>

      {hasText && (
        <>
        <div className="mb-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Text</div>
        <textarea aria-label="Element text" data-testid="qe-text" value={node.props.text ?? ""} onChange={(e) => p.onProp("text", e.target.value)} rows={2} className="mb-2 w-full resize-none rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-2 py-1.5 text-[length:var(--text-sm)] leading-snug text-[var(--text-primary)] outline-none focus:border-[var(--bg-hover)]" />
        </>
      )}
      {node.type === "Input" && (
        <input aria-label="Placeholder" value={node.props.placeholder ?? ""} onChange={(e) => p.onProp("placeholder", e.target.value)} className="mb-2 h-[28px] w-full rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-2 text-[length:var(--text-sm)] outline-none focus:border-[var(--bg-hover)]" />
      )}

      {!isMedia && <ColorRow label="Text color" value={node.style.color ?? ""} colors={palette} onPick={(v) => p.onStyle("color", v, hasChildren && deep)} />}
      <ColorRow label="Background" value={node.style.background ?? ""} colors={palette} allowClear onPick={(v) => p.onStyle("background", v, false)} />

      {!isMedia && (
        <div className="mb-2">
          <div className="mb-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Font</div>
          <div className="flex items-center gap-1.5">
            <select aria-label="Font" data-testid="qe-font" value={fontValue} onChange={(e) => e.target.value && e.target.value !== "custom" && p.onStyle("fontFamily", e.target.value, hasChildren && deep)} className="h-[28px] min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-1.5 text-[length:var(--text-sm)] text-[var(--text-primary)] outline-none">
              <option value="">Default (inherit)</option>
              {fontValue === "custom" && <option value="custom">Custom</option>}
              {FONTS.map((f) => (<option key={f.id} value={f.stack} style={{ fontFamily: f.stack }}>{f.label}</option>))}
            </select>
            <button type="button" onClick={() => p.onStyle("fontSize", `${Math.max(8, size - 1)}px`, false)} aria-label="Smaller text" className="h-[28px] w-[28px] rounded-[var(--radius-sm)] border border-[color:var(--line-2)] text-[length:var(--text-sm)] hover:bg-[var(--bg-3)]">A-</button>
            <button type="button" onClick={() => p.onStyle("fontSize", `${size + 1}px`, false)} aria-label="Bigger text" className="h-[28px] w-[28px] rounded-[var(--radius-sm)] border border-[color:var(--line-2)] text-[length:var(--text-md)] hover:bg-[var(--bg-3)]">A+</button>
            <button type="button" onClick={() => p.onStyle("fontWeight", bold ? "400" : "700", false)} aria-label="Bold" className={`h-[28px] w-[28px] rounded-[var(--radius-sm)] border text-[length:var(--text-sm)] font-bold ${bold ? "border-[var(--text-secondary)] bg-[var(--bg-raised)]" : "border-[color:var(--line-2)] hover:bg-[var(--bg-3)]"}`}>B</button>
          </div>
          {hasChildren && (
            <label className="mt-1.5 flex cursor-pointer items-center gap-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
              <input type="checkbox" checked={deep} onChange={(e) => setDeep(e.target.checked)} className="h-3 w-3" />
              Apply font and text color to everything inside
            </label>
          )}
        </div>
      )}

      {canMove && (
        <div className="mb-2 rounded-[var(--radius-md)] border border-[var(--bg-raised)] bg-[var(--bg-2)] p-2" data-testid="qe-move">
          <div className="mb-1.5 text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-3)]">Move</div>
          <div className="flex items-center gap-2">
            <div className="flex-1 text-[length:var(--text-sm)] text-[var(--text-primary)]"><span className="font-medium">Only this element</span><div className="truncate text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{node.name}</div></div>
            <button type="button" onClick={() => p.onMoveElement(-1)} aria-label="Move element up" title="Move this element up one place among its siblings" data-testid="qe-el-up" className="flex h-[28px] w-[34px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--bg-hover)] hover:bg-[var(--bg-3)]"><span className="inline-block -rotate-90"><Icon name="chevron" size={14} /></span></button>
            <button type="button" onClick={() => p.onMoveElement(1)} aria-label="Move element down" title="Move this element down one place among its siblings" data-testid="qe-el-down" className="flex h-[28px] w-[34px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--bg-hover)] hover:bg-[var(--bg-3)]"><span className="inline-block rotate-90"><Icon name="chevron" size={14} /></span></button>
          </div>
          {parent && parent.type !== "Page" && (
            <div className="mt-1.5 flex items-center gap-2 border-t border-[var(--bg-raised)] pt-1.5">
              <div className="flex-1 text-[length:var(--text-sm)] text-[var(--text-primary)]"><span className="font-medium">Whole group / list</span><div className="truncate text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{parent.name} · {parent.children.length} items</div></div>
              <button type="button" onClick={() => p.onMoveGroup(-1)} aria-label="Move whole group up" title="Move the whole group up one place on the page" data-testid="qe-grp-up" className="flex h-[28px] w-[34px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--bg-hover)] hover:bg-[var(--bg-3)]"><span className="inline-block -rotate-90"><Icon name="chevron" size={14} /></span></button>
              <button type="button" onClick={() => p.onMoveGroup(1)} aria-label="Move whole group down" title="Move the whole group down one place on the page" data-testid="qe-grp-down" className="flex h-[28px] w-[34px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--bg-hover)] hover:bg-[var(--bg-3)]"><span className="inline-block rotate-90"><Icon name="chevron" size={14} /></span></button>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        {parent && <button type="button" onClick={p.onSelectParent} data-testid="qe-select-group" className="h-[28px] flex-1 rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:bg-[var(--bg-3)]">Select group</button>}
        {canMove && <button type="button" onClick={p.onDuplicate} className="h-[28px] flex-1 rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:bg-[var(--bg-3)]">Duplicate</button>}
        {canMove && <button type="button" onClick={p.onDelete} className="h-[28px] flex-1 rounded-[var(--radius-sm)] border border-[var(--danger)] text-[length:var(--text-sm)] text-[color:var(--danger)] hover:bg-[var(--danger)]">Delete</button>}
      </div>
    </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
