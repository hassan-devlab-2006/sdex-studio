"use client";

import type { ForgeProject } from "@/lib/ast/types";
import { countNodes } from "@/lib/ast/ops";
import { PreviewFrame, type PreviewHandlers } from "./Preview";

const NOOP: PreviewHandlers = {
  selectedId: null,
  dropTargetId: null,
  onSelect: () => {},
  onNodeDragStart: () => {},
  onNodeDragOver: () => {},
  onNodeDrop: () => {},
  onDragEnd: () => {},
};

export type ForgeVersion = {
  id: string;
  projectId: string;
  name: string;
  at: number;
  ast: ForgeProject["ast"];
};

function Thumb({ project }: { project: ForgeProject }) {
  const width = 236;
  const height = 130;
  const scale = 0.3;
  return (
    <div className="pointer-events-none overflow-hidden" style={{ width, height }}>
      <div
        style={{
          width: width / scale,
          height: height / scale,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <PreviewFrame node={project.ast} handlers={NOOP} />
      </div>
    </div>
  );
}

export function VersionsPanel({
  project,
  versions,
  onSaveVersion,
  onRestore,
  onClose,
}: {
  project: ForgeProject;
  versions: ForgeVersion[];
  onSaveVersion: () => void;
  onRestore: (version: ForgeVersion) => void;
  onClose: () => void;
}) {
  const mine = versions.filter((version) => version.projectId === project.id);
  return (
    <aside aria-label="Versions" className="fixed bottom-14 left-[var(--rail-w)] top-14 z-30 flex w-[560px] flex-col border-r border-[color:var(--line-1)] bg-[var(--bg-0)] shadow-[24px_0_60px_rgba(0,0,0,0.55)]">
      <div className="flex h-12 flex-none items-center gap-3 border-b border-[color:var(--line-1)] px-4">
        <span className="text-[length:var(--text-sm)] font-semibold tracking-[0.08em] text-[color:var(--fg-1)]">VERSIONS</span>
        <span className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
          {project.name} · {countNodes(project.ast)} nodes now
        </span>
        <button
          onClick={onSaveVersion}
          className="ml-auto flex h-[24px] items-center gap-1 rounded-[var(--radius-sm)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] px-2.5 text-[length:var(--text-xs)] font-semibold text-[color:var(--bg-0)] hover:bg-white"
        >
          Save version
        </button>
        <button
          onClick={onClose}
          aria-label="Close versions"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
        >
          ✕
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        <p className="mb-2 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
          A version is a frozen copy of this project. Restoring one brings its layout, styles and theme back, and the
          current state stays in history so you can undo the restore.
        </p>
        {mine.length === 0 && (
          <div className="rounded-[var(--radius-md)] border border-dashed border-[#2a2a33] px-3 py-6 text-center text-[length:var(--text-sm)] text-[color:var(--fg-3)]">
            No versions saved yet. Save one before a big change.
          </div>
        )}
        <div className="flex flex-col gap-2">
          {mine.map((version) => (
            <div
              key={version.id}
              className="flex gap-2 overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-2"
            >
              <div className="flex-none overflow-hidden rounded-[var(--radius-sm)] border border-[color:var(--line-1)]">
                <Thumb project={{ ...project, ast: version.ast }} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[length:var(--text-sm)] text-[color:var(--fg-1)]">{version.name}</span>
                <span className="text-[9.5px] text-[color:var(--fg-3)]">
                  {new Date(version.at).toLocaleString()} · {countNodes(version.ast)} nodes
                </span>
                <button
                  onClick={() => onRestore(version)}
                  className="mt-auto flex h-[22px] w-[74px] items-center justify-center rounded-[var(--radius-sm)] border border-[#2e2e37] text-[length:var(--text-xs)] text-[color:var(--fg-2)] hover:border-[color:var(--line-3)] hover:text-[color:var(--fg-1)]"
                >
                  Restore
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
