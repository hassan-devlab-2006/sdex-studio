"use client";

import { useRef } from "react";

type Props = {
  nodeId: string;
  canEdit: boolean;
  onEdit: () => void;
  onRemove: () => void;
  onAdd: () => void;
  onUp: () => void;
  onDown: () => void;
  onGrab: () => void;
  onGrabEnd: () => void;
  isImage: boolean;
  onPickImage: (file: File) => void;
  gone: boolean;
  onRestoreGone: () => void;
  onGroup?: () => void;
  canGroup?: boolean;
  onUngroup?: () => void;
  canUngroup?: boolean;
  groupCount?: number;
};

/** Selection actions. Lives in the editor's top toolbar row, never over the canvas. */
export function SelectionBar(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const b = "flex h-[26px] w-[26px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)] hover:text-white";
  const ic = { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <div data-testid="selection-bar" className="flex flex-none items-center gap-0.5 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-[3px]">
      <span className="max-w-[130px] truncate pl-1.5 pr-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Editing</span>
      {p.isImage && (<><input ref={fileRef} data-testid="sb-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onPickImage(f); e.currentTarget.value = ""; }} />
        <button type="button" data-testid="sb-image" onClick={() => fileRef.current?.click()} aria-label="Replace image" title="Replace image with your own" className={b}><svg {...ic}><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" /></svg></button></>)}
      <button type="button" data-testid="sb-edit" onClick={p.onEdit} aria-label="Edit" title={p.canEdit ? "Edit the text and style" : "Edit style"} className={b}><svg {...ic}><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg></button>
      <button type="button" data-testid="sb-grab" draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "copyMove"; e.dataTransfer.setData("application/x-forge-node", p.nodeId); p.onGrab(); }} onDragEnd={p.onGrabEnd}
        aria-label="Move: drag me, or use the arrows" title="Drag to move" className={`${b} cursor-grab active:cursor-grabbing`}><svg {...ic}><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.6-2.2L4 15.5a1.5 1.5 0 0 1 2.4-1.7L9 16" /></svg></button>
      <button type="button" data-testid="sb-up" onClick={p.onUp} aria-label="Move up" title="Move up" className={b}><svg {...ic}><path d="m6 14 6-6 6 6" /></svg></button>
      <button type="button" data-testid="sb-down" onClick={p.onDown} aria-label="Move down" title="Move down" className={b}><svg {...ic}><path d="m6 10 6 6 6-6" /></svg></button>
      {(p.canGroup || p.canUngroup) && <span className="mx-0.5 h-[16px] w-px bg-[var(--bg-hover)]" />}
      {p.canGroup && (
        <button type="button" data-testid="sb-group" onClick={p.onGroup} aria-label="Group" title={`Group ${p.groupCount ?? 2} blocks into one container`} className="flex h-[26px] items-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-raised)] hover:text-white">
          <svg {...ic}><rect x="3.5" y="3.5" width="17" height="17" rx="2" strokeDasharray="3 2" /><rect x="8.5" y="8.5" width="7" height="7" rx="1" /></svg>
          <span className="text-[length:var(--text-xs)]">Group</span>
        </button>
      )}
      {p.canUngroup && (
        <button type="button" data-testid="sb-ungroup" onClick={p.onUngroup} aria-label="Ungroup" title="Put the blocks back where the group is" className="flex h-[26px] items-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-raised)] hover:text-white">
          <svg {...ic}><rect x="3.5" y="3.5" width="17" height="17" rx="2" strokeDasharray="3 2" /><path d="M8 12h8" /></svg>
          <span className="text-[length:var(--text-xs)]">Ungroup</span>
        </button>
      )}
      <span className="mx-0.5 h-[16px] w-px bg-[var(--bg-hover)]" />
      <button type="button" data-testid="sb-add" onClick={p.onAdd} aria-label="Add another like this" title="Add another like this" className={b}><svg {...ic}><path d="M12 5v14M5 12h14" /></svg></button>
      <button type="button" data-testid="sb-remove" onClick={p.onRemove} aria-label="Remove" title="Remove" className={`${b} hover:!bg-[#3a1f22] hover:!text-[color:var(--danger)]`}><svg {...ic}><path d="M6 6l12 12M18 6 6 18" /></svg></button>
    </div>
  );
}
