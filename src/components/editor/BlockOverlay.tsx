"use client";

/**
 * The handles on the block you have selected: resize it, and move it up or down the page.
 *
 * Everything here is drawn in a fixed overlay that follows the block's box, not inside the block:
 * the page is the person's design, and an editor that writes its own handles into that markup
 * exports them. A drag only previews; the tree is written once, on release, so resizing is one undo
 * step and the canvas does not re-render on every pointer move.
 */

import { useEffect, useRef, useState } from "react";
import { useSelectionState } from "@/lib/editor/selectionStore";

type Corner = "nw" | "ne" | "sw" | "se" | "n" | "s" | "e" | "w";

const CORNERS: { corner: Corner; cursor: string }[] = [
  { corner: "nw", cursor: "nwse-resize" },
  { corner: "n", cursor: "ns-resize" },
  { corner: "ne", cursor: "nesw-resize" },
  { corner: "e", cursor: "ew-resize" },
  { corner: "se", cursor: "nwse-resize" },
  { corner: "s", cursor: "ns-resize" },
  { corner: "sw", cursor: "nesw-resize" },
  { corner: "w", cursor: "ew-resize" },
];

/** Where a corner sits on a box, in viewport pixels. */
function cornerAt(corner: Corner, box: { x: number; y: number; w: number; h: number }) {
  const x = corner.includes("w") ? box.x : corner.includes("e") ? box.x + box.w : box.x + box.w / 2;
  const y = corner.includes("n") ? box.y : corner.includes("s") ? box.y + box.h : box.y + box.h / 2;
  return { x, y };
}

type Box = { x: number; y: number; w: number; h: number };

export function BlockOverlay({
  projectId,
  onResize,
  onMove,
}: {
  projectId: string | null;
  onResize: (size: { width?: string; height?: string }) => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const selection = useSelectionState();
  const anchor = selection.selection;
  const active = anchor && anchor.projectId === projectId && selection.multi.length === 0;
  const nodeId = active ? anchor.nodeId : null;
  const [box, setBox] = useState<Box | null>(null);
  const [drag, setDrag] = useState<{ corner: Corner; start: Box; dx: number; dy: number } | null>(null);
  const raf = useRef(0);

  // The box is read from the canvas, never from a style: a block can be sized by its content, by a
  // parent's flex rules, or by a media query, and the handle has to sit on what is actually drawn.
  useEffect(() => {
    if (!nodeId) {
      setBox(null);
      return;
    }
    const read = () => {
      const el = document.querySelector(`[data-forge-id="${CSS.escape(nodeId)}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        setBox((b) => (b && Math.abs(b.x - r.left) < 0.5 && Math.abs(b.y - r.top) < 0.5 && Math.abs(b.w - r.width) < 0.5 && Math.abs(b.h - r.height) < 0.5 ? b : { x: r.left, y: r.top, w: r.width, h: r.height }));
      } else setBox(null);
      raf.current = requestAnimationFrame(read);
    };
    raf.current = requestAnimationFrame(read);
    return () => cancelAnimationFrame(raf.current);
  }, [nodeId]);

  useEffect(() => {
    if (!drag) return;
    const move = (event: PointerEvent) => {
      setDrag((d) => (d ? { ...d, dx: event.clientX - d.start.x, dy: event.clientY - d.start.y } : d));
    };
    const up = () => {
      setDrag((current) => {
        if (!current) return null;
        const width = Math.round(current.start.w + current.dx);
        const height = Math.round(current.start.h + current.dy);
        const size: { width?: string; height?: string } = {};
        // Only the axes the corner actually moves are written, so a resize never pins a height that
        // was being decided by the content.
        if (/[ew]/.test(current.corner) && Math.abs(current.dx) > 1 && width > 0) size.width = `${width}px`;
        if (/[ns]/.test(current.corner) && Math.abs(current.dy) > 1 && height > 0) size.height = `${height}px`;
        if (Object.keys(size).length) onResize(size);
        return null;
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [drag, onResize]);

  if (!box || !nodeId) return null;
  const shown: Box = drag ? { ...drag.start, w: Math.max(8, drag.start.w + drag.dx), h: Math.max(8, drag.start.h + drag.dy) } : box;
  const atTop = box.y > 44;

  return (
    <div data-testid="block-overlay" aria-hidden style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 60 }}>
      <div
        style={{
          position: "fixed",
          left: shown.x,
          top: shown.y,
          width: shown.w,
          height: shown.h,
          border: "1px solid var(--accent, var(--c-sky-5))",
          pointerEvents: "none",
          transition: drag ? "none" : "border-color 120ms ease",
        }}
      />
      {/* The grab handle: it says the block can be moved, and gives the keyboard the same move. */}
      <div
        data-testid="block-grab"
        style={{
          position: "fixed",
          left: Math.max(4, box.x - 1),
          top: atTop ? box.y - 24 : box.y + box.h + 4,
          display: "flex",
          alignItems: "center",
          gap: 2,
          height: 20,
          padding: "0 4px",
          borderRadius: 6,
          border: "1px solid var(--line-2, var(--c-neutral-26))",
          background: "var(--bg-2, var(--c-neutral-7))",
          color: "var(--fg-2, var(--c-neutral-40))",
          font: "600 10px/1 system-ui, sans-serif",
          pointerEvents: "auto",
          userSelect: "none",
        }}
      >
        <span title="Drag the block itself to move it. Alt+Up and Alt+Down move it too." style={{ cursor: "grab", padding: "0 2px" }}>⠿</span>
        <button type="button" aria-label="Move block up" onClick={() => onMove(-1)} style={{ all: "unset", cursor: "pointer", padding: "0 3px" }}>↑</button>
        <button type="button" aria-label="Move block down" onClick={() => onMove(1)} style={{ all: "unset", cursor: "pointer", padding: "0 3px" }}>↓</button>
      </div>
      {CORNERS.map((handle) => {
        const at = cornerAt(handle.corner, box);
        return (
          <div
            key={handle.corner}
            data-testid={`resize-${handle.corner}`}
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setDrag({ corner: handle.corner, start: { x: event.clientX, y: event.clientY, w: box.w, h: box.h }, dx: 0, dy: 0 });
            }}
            style={{
              position: "fixed",
              left: at.x - 5,
              top: at.y - 5,
              width: 10,
              height: 10,
              borderRadius: 2,
              border: "1px solid var(--bg-0, #0d0d10)",
              background: "var(--accent, var(--c-sky-5))",
              cursor: handle.cursor,
              pointerEvents: "auto",
            }}
          />
        );
      })}
    </div>
  );
}
