"use client";

/**
 * The strip that follows the selected block.
 *
 * It is the Puck ActionBar idea: actions live next to the thing they act on instead of in a distant
 * toolbar. It holds structure only - edit, duplicate, group, layer order, more - and never colour,
 * font or alignment, because those belong in the panel.
 *
 * It is drawn in a portal at the top level so the canvas's own zoom transform cannot drag it out of
 * place, and it re-measures the block's box rather than trusting a cached rectangle.
 */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

type Box = { left: number; top: number; width: number };

export function SelectionActionBar({
  nodeId,
  canGroup,
  canUngroup,
  editing,
  onEdit,
  onDuplicate,
  onGroup,
  onUngroup,
  onUp,
  onDown,
  onMore,
}: {
  nodeId: string;
  canGroup: boolean;
  canUngroup: boolean;
  editing: boolean;
  onEdit: () => void;
  onDuplicate: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onUp: () => void;
  onDown: () => void;
  onMore: () => void;
}) {
  const [box, setBox] = useState<Box | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      const element = document.querySelector(`[data-forge-id="${nodeId}"]`);
      if (!element) {
        setBox(null);
        return;
      }
      const rect = element.getBoundingClientRect();
      setBox((previous) => {
        if (previous && Math.abs(previous.left - rect.left) < 0.5 && Math.abs(previous.top - rect.top) < 0.5 && Math.abs(previous.width - rect.width) < 0.5) {
          return previous;
        }
        return { left: rect.left, top: rect.top, width: rect.width };
      });
      frame = window.requestAnimationFrame(measure);
    };
    frame = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(frame);
  }, [nodeId]);

  if (!mounted || !box) return null;

  const width = 210;
  const left = Math.min(Math.max(8, box.left), Math.max(8, window.innerWidth - width - 8));
  // Stay inside the canvas: when the block sits against the top of the preview there is no room
  // above it, so the strip goes just inside its top edge instead of over the canvas header.
  const pane = document.querySelector("[data-preview-body]");
  const paneTop = pane ? pane.getBoundingClientRect().top : 44;
  const top = box.top - 30 < paneTop + 2 ? box.top + 2 : box.top - 30;

  const button =
    "flex h-[22px] w-[22px] items-center justify-center rounded-[4px] text-[color:var(--fg-2)] transition-colors duration-[var(--motion-hover)] hover:bg-[var(--bg-4)] hover:text-[color:var(--fg-1)] disabled:pointer-events-none disabled:opacity-25";

  return createPortal(
    <div
      data-testid="selection-action-bar"
      className="pointer-events-auto fixed z-[45] flex items-center gap-[2px] rounded-[6px] border border-[color:var(--line-2)] bg-[var(--bg-3)]/95 px-1 py-[3px] shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-sm"
      style={{ left, top, width }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <button type="button" aria-label="Edit text" title="Edit this block" onClick={onEdit} className={`${button} ${editing ? "bg-[var(--bg-5)] text-[color:var(--fg-1)]" : ""}`}>
        <Icon name="text" size={12} />
      </button>
      <button type="button" aria-label="Duplicate" title="Duplicate" onClick={onDuplicate} className={button}>
        <Icon name="copy" size={12} />
      </button>
      {canGroup && (
        <button type="button" aria-label="Group" title="Group the selected blocks" onClick={onGroup} className={button}>
          <Icon name="components" size={12} />
        </button>
      )}
      {canUngroup && (
        <button type="button" aria-label="Ungroup" title="Put the blocks back" onClick={onUngroup} className={button}>
          <Icon name="layers" size={12} />
        </button>
      )}
      <span className="mx-[2px] h-[14px] w-px bg-[var(--line-2)]" />
      <button type="button" aria-label="Move up" title="Move up" onClick={onUp} className={button}>
        <Icon name="up" size={12} />
      </button>
      <button type="button" aria-label="Move down" title="Move down" onClick={onDown} className={button}>
        <Icon name="down" size={12} />
      </button>
      <span className="mx-[2px] h-[14px] w-px bg-[var(--line-2)]" />
      <button type="button" aria-label="More" title="More actions" onClick={onMore} className={button}>
        <Icon name="trash" size={12} />
      </button>
    </div>,
    document.body,
  );
}
