"use client";

import { useEffect, useRef, useState } from "react";
import type { ForgeNode } from "@/lib/ast/types";
import { FONTS } from "@/lib/ast/fonts";
import { Icon } from "./Icon";
import * as DialogPrimitive from "@radix-ui/react-dialog";

const SWATCHES = ["#FFFFFF", "#F2F2F4", "#9A9AA5", "#1f1f22", "#0e0e0e", "#EF4444", "#F97316", "#EAB308", "#22C55E", "#14B8A6", "#3B82F6", "#6366F1", "#A855F7", "#EC4899"];
const hex6 = (v: string | undefined) => (v && /^#[0-9a-f]{6}$/i.test(v) ? v : "#0e0e0e");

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
      <div className="mb-1 flex items-center justify-between text-[10px] text-[#85858f]">
        <span>{label}</span>
        <span className="font-mono text-[9px] text-[#8e8e9a]">{value || "none"}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <label className="relative block h-[20px] w-[20px] cursor-pointer overflow-hidden rounded-full border border-[#3a3a46]" style={{ background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }} title="Custom color">
          <input type="color" aria-label={`${label} custom`} value={hex6(value)} onChange={(e) => onPick(e.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        {allowClear && (
          <button type="button" onClick={() => onPick("")} title="No color" className="flex h-[20px] w-[20px] items-center justify-center rounded-full border border-[#3a3a46] text-[10px] text-[#9c9ca7] hover:text-white">⌀</button>
        )}
        {colors.map((c) => (
          <button type="button" key={c} onClick={() => onPick(c)} title={c} aria-label={`${label} ${c}`} className="h-[20px] w-[20px] rounded-full border" style={{ background: c, borderColor: value && value.toUpperCase() === c ? "#fff" : "#3a3a46", boxShadow: value && value.toUpperCase() === c ? "0 0 0 1px #fff" : "none" }} />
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
      className={`fixed z-40 overflow-y-auto border border-[#2c2c36] bg-[#1d1d21] p-3 text-[#dcdce3] shadow-2xl focus:outline-none ${p.mobile ? "inset-x-0 bottom-[56px] max-h-[58vh] rounded-t-[14px]" : "w-[316px] rounded-[12px] bg-[#1d1d21]/95 backdrop-blur"}`}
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
        <input aria-label="Element name" data-testid="qe-name" value={node.name} onChange={(e) => p.onName(e.target.value)} className="h-[28px] min-w-0 flex-1 rounded-[6px] border border-[#26262e] bg-[#19191c] px-2 text-[12px] font-medium text-[#f2f2f4] outline-none focus:border-[#4a4a58]" />
        <span className="rounded-[4px] border border-[#26262e] px-1.5 py-0.5 font-mono text-[9px] text-[#8e8e9a]">{node.type}</span>
        <button type="button" onClick={p.onClose} aria-label="Close quick edit" className="flex h-[22px] w-[22px] items-center justify-center rounded-[5px] text-[#9c9ca7] hover:bg-[#28282e] hover:text-white">✕</button>
      </div>

      {hasText && (
        <>
        <div className="mb-1 text-[10px] text-[#85858f]">Text</div>
        <textarea aria-label="Element text" data-testid="qe-text" value={node.props.text ?? ""} onChange={(e) => p.onProp("text", e.target.value)} rows={2} className="mb-2 w-full resize-none rounded-[6px] border border-[#26262e] bg-[#19191c] px-2 py-1.5 text-[11.5px] leading-snug text-[#dcdce3] outline-none focus:border-[#4a4a58]" />
        </>
      )}
      {node.type === "Input" && (
        <input aria-label="Placeholder" value={node.props.placeholder ?? ""} onChange={(e) => p.onProp("placeholder", e.target.value)} className="mb-2 h-[28px] w-full rounded-[6px] border border-[#26262e] bg-[#19191c] px-2 text-[11.5px] outline-none focus:border-[#4a4a58]" />
      )}

      {!isMedia && <ColorRow label="Text color" value={node.style.color ?? ""} colors={palette} onPick={(v) => p.onStyle("color", v, hasChildren && deep)} />}
      <ColorRow label="Background" value={node.style.background ?? ""} colors={palette} allowClear onPick={(v) => p.onStyle("background", v, false)} />

      {!isMedia && (
        <div className="mb-2">
          <div className="mb-1 text-[10px] text-[#85858f]">Font</div>
          <div className="flex items-center gap-1.5">
            <select aria-label="Font" data-testid="qe-font" value={fontValue} onChange={(e) => e.target.value && e.target.value !== "custom" && p.onStyle("fontFamily", e.target.value, hasChildren && deep)} className="h-[28px] min-w-0 flex-1 rounded-[6px] border border-[#26262e] bg-[#19191c] px-1.5 text-[11px] text-[#dcdce3] outline-none">
              <option value="">Default (inherit)</option>
              {fontValue === "custom" && <option value="custom">Custom</option>}
              {FONTS.map((f) => (<option key={f.id} value={f.stack} style={{ fontFamily: f.stack }}>{f.label}</option>))}
            </select>
            <button type="button" onClick={() => p.onStyle("fontSize", `${Math.max(8, size - 1)}px`, false)} aria-label="Smaller text" className="h-[28px] w-[28px] rounded-[6px] border border-[#33333d] text-[11px] hover:bg-[#28282e]">A-</button>
            <button type="button" onClick={() => p.onStyle("fontSize", `${size + 1}px`, false)} aria-label="Bigger text" className="h-[28px] w-[28px] rounded-[6px] border border-[#33333d] text-[13px] hover:bg-[#28282e]">A+</button>
            <button type="button" onClick={() => p.onStyle("fontWeight", bold ? "400" : "700", false)} aria-label="Bold" className={`h-[28px] w-[28px] rounded-[6px] border text-[12px] font-bold ${bold ? "border-[#8a8a98] bg-[#22222a]" : "border-[#33333d] hover:bg-[#28282e]"}`}>B</button>
          </div>
          {hasChildren && (
            <label className="mt-1.5 flex cursor-pointer items-center gap-1.5 text-[10px] text-[#9c9ca7]">
              <input type="checkbox" checked={deep} onChange={(e) => setDeep(e.target.checked)} className="h-3 w-3" />
              Apply font and text color to everything inside
            </label>
          )}
        </div>
      )}

      {canMove && (
        <div className="mb-2 rounded-[8px] border border-[#2d2d35] bg-[#19191c] p-2" data-testid="qe-move">
          <div className="mb-1.5 text-[10px] font-semibold tracking-[0.08em] text-[#8e8e9a] uppercase">Move</div>
          <div className="flex items-center gap-2">
            <div className="flex-1 text-[11px] text-[#dcdce3]"><span className="font-medium">Only this element</span><div className="truncate text-[9.5px] text-[#8e8e9a]">{node.name}</div></div>
            <button type="button" onClick={() => p.onMoveElement(-1)} aria-label="Move element up" data-testid="qe-el-up" className="flex h-[28px] w-[34px] items-center justify-center rounded-[6px] border border-[#2c2c36] hover:bg-[#28282e]"><span className="inline-block -rotate-90"><Icon name="chevron" size={12} /></span></button>
            <button type="button" onClick={() => p.onMoveElement(1)} aria-label="Move element down" data-testid="qe-el-down" className="flex h-[28px] w-[34px] items-center justify-center rounded-[6px] border border-[#2c2c36] hover:bg-[#28282e]"><span className="inline-block rotate-90"><Icon name="chevron" size={12} /></span></button>
          </div>
          {parent && parent.type !== "Page" && (
            <div className="mt-1.5 flex items-center gap-2 border-t border-[#2d2d35] pt-1.5">
              <div className="flex-1 text-[11px] text-[#dcdce3]"><span className="font-medium">Whole group / list</span><div className="truncate text-[9.5px] text-[#8e8e9a]">{parent.name} · {parent.children.length} items</div></div>
              <button type="button" onClick={() => p.onMoveGroup(-1)} aria-label="Move whole group up" data-testid="qe-grp-up" className="flex h-[28px] w-[34px] items-center justify-center rounded-[6px] border border-[#2c2c36] hover:bg-[#28282e]"><span className="inline-block -rotate-90"><Icon name="chevron" size={12} /></span></button>
              <button type="button" onClick={() => p.onMoveGroup(1)} aria-label="Move whole group down" data-testid="qe-grp-down" className="flex h-[28px] w-[34px] items-center justify-center rounded-[6px] border border-[#2c2c36] hover:bg-[#28282e]"><span className="inline-block rotate-90"><Icon name="chevron" size={12} /></span></button>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        {parent && <button type="button" onClick={p.onSelectParent} data-testid="qe-select-group" className="h-[28px] flex-1 rounded-[6px] border border-[#26262e] text-[10.5px] text-[#c9c9d2] hover:bg-[#28282e]">Select group</button>}
        {canMove && <button type="button" onClick={p.onDuplicate} className="h-[28px] flex-1 rounded-[6px] border border-[#26262e] text-[10.5px] text-[#c9c9d2] hover:bg-[#28282e]">Duplicate</button>}
        {canMove && <button type="button" onClick={p.onDelete} className="h-[28px] flex-1 rounded-[6px] border border-[#4a2a2a] text-[10.5px] text-[#f0a0a0] hover:bg-[#322022]">Delete</button>}
      </div>
    </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
