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
import { FolderInput, GripVertical } from "lucide-react";
import { Icon } from "./Icon";
import { Dialog, DialogContent, DialogTrigger } from "../ui/primitives";

type Box = { left: number; top: number; width: number };

export function SelectionActionBar({
  nodeId,
  canGroup,
  canUngroup,
  editing,
  sourceProjectName,
  onEdit,
  onDuplicate,
  onGroup,
  onUngroup,
  onUp,
  onDown,
  onGrab,
  onGrabEnd,
  transferTargets,
  onTransfer,
  onMore,
}: {
  nodeId: string;
  canGroup: boolean;
  canUngroup: boolean;
  editing: boolean;
  sourceProjectName: string;
  onEdit: () => void;
  onDuplicate: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onUp: () => void;
  onDown: () => void;
  onGrab: () => void;
  onGrabEnd: () => void;
  transferTargets: { id: string; name: string }[];
  onTransfer: (targetProjectId: string, mode: "move" | "copy") => void;
  onMore: () => void;
}) {
  const [box, setBox] = useState<Box | null>(null);
  const [mounted, setMounted] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [destinationId, setDestinationId] = useState("");
  const destination = transferTargets.find((project) => project.id === destinationId);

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

  const width = 264;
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
      <button
        type="button"
        data-testid="selection-drag-handle"
        aria-label="Drag selected block"
        title="Drag to move; hold Alt to copy"
        draggable
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "copyMove";
          event.dataTransfer.setData("application/x-forge-node", nodeId);
          onGrab();
        }}
        onDragEnd={onGrabEnd}
        className={`${button} cursor-grab active:cursor-grabbing`}
      >
        <GripVertical size={13} aria-hidden="true" />
      </button>
      {transferTargets.length > 0 && (
        <Dialog
          open={transferOpen}
          onOpenChange={(open) => {
            setTransferOpen(open);
            if (!open) setDestinationId("");
          }}
        >
          <DialogTrigger asChild>
            <button
              type="button"
              data-testid="selection-transfer"
              aria-label="Move or copy selected blocks to another open project"
              title="Move or copy selected blocks to another open project"
              className={`${button} min-w-[78px] gap-1 px-1 whitespace-nowrap text-[10px] leading-none`}
            >
              <FolderInput size={13} aria-hidden="true" />
              <span>Move / copy</span>
            </button>
          </DialogTrigger>
          <DialogContent
            label="Move or copy selected content"
            description="Choose an open destination project, then choose whether to move or copy. Cross-project changes are reviewed before they are applied."
            width="480px"
            className="z-[130]"
            overlayClassName="z-[129]"
            testId="selection-transfer-dialog"
          >
            <header className="border-b border-[color:var(--line-1)] px-5 py-4">
              <h2 className="text-[length:var(--text-xl)] font-semibold text-[color:var(--fg-1)]">Move or copy selected content</h2>
              <p className="mt-1 text-[length:var(--text-sm)] leading-relaxed text-[color:var(--fg-3)]">
                Move removes it from this project; Copy leaves the original here. You can review the cross-project changes before anything is applied.
              </p>
            </header>
            <div className="flex-1 px-5 py-4">
              <label htmlFor="selection-transfer-destination" className="mb-1.5 block text-[length:var(--text-sm)] font-medium text-[color:var(--fg-2)]">Destination project</label>
              <select
                id="selection-transfer-destination"
                data-testid="transfer-destination"
                value={destinationId}
                onChange={(event) => setDestinationId(event.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-3 text-[length:var(--text-md)] text-[color:var(--fg-1)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <option value="">Choose a destination…</option>
                {transferTargets.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
              <div data-testid="transfer-route" className="mt-4 grid gap-2 rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-3 py-2.5 text-[length:var(--text-sm)]">
                <div className="flex items-center gap-3"><span className="w-[76px] flex-none text-[color:var(--fg-3)]">Source</span><strong data-testid="transfer-source" className="min-w-0 truncate font-medium text-[color:var(--fg-1)]">{sourceProjectName}</strong></div>
                <div className="flex items-center gap-3"><span className="w-[76px] flex-none text-[color:var(--fg-3)]">Destination</span><strong className="min-w-0 truncate font-medium text-[color:var(--fg-1)]">{destination?.name ?? "Choose a destination"}</strong></div>
                <div className="flex items-center gap-3"><span className="w-[76px] flex-none text-[color:var(--fg-3)]">Placement</span><strong data-testid="transfer-placement" className="min-w-0 font-medium text-[color:var(--fg-1)]">At the end of the destination page</strong></div>
              </div>
            </div>
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-[color:var(--line-1)] bg-[var(--bg-2)] px-5 py-3">
              <button type="button" onClick={() => setTransferOpen(false)} className="h-[34px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] px-3 text-[length:var(--text-md)] text-[color:var(--fg-2)] hover:border-[color:var(--line-3)] hover:text-[color:var(--fg-1)]">Cancel</button>
              <button
                type="button"
                data-testid="transfer-copy"
                disabled={!destination}
                onClick={() => { if (destination) { onTransfer(destination.id, "copy"); setTransferOpen(false); } }}
                className="h-[34px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] px-3 text-[length:var(--text-md)] text-[color:var(--fg-1)] hover:bg-[var(--bg-4)] disabled:cursor-not-allowed disabled:opacity-40"
              >{destination ? `Copy to ${destination.name}` : "Copy"}</button>
              <button
                type="button"
                data-testid="transfer-move"
                disabled={!destination}
                onClick={() => { if (destination) { onTransfer(destination.id, "move"); setTransferOpen(false); } }}
                className="h-[34px] rounded-[var(--radius-md)] bg-[var(--fg-1)] px-4 text-[length:var(--text-md)] font-semibold text-[color:var(--bg-0)] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >{destination ? `Move to ${destination.name}` : "Move"}</button>
            </footer>
          </DialogContent>
        </Dialog>
      )}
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
