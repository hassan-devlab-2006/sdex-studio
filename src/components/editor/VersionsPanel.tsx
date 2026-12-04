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
    <aside aria-label="Versions" className="fixed bottom-14 left-[var(--rail-w)] top-14 z-30 flex w-[560px] flex-col border-r border-[#2b2b30] bg-[#101012] shadow-[24px_0_60px_rgba(0,0,0,0.55)]">
      <div className="flex h-12 flex-none items-center gap-3 border-b border-[#2b2b30] px-4">
        <span className="text-[12px] font-semibold tracking-[0.08em] text-[#ededf1]">VERSIONS</span>
        <span className="text-[10px] text-[#8e8e9a]">
          {project.name} · {countNodes(project.ast)} nodes now
        </span>
        <button
          onClick={onSaveVersion}
          className="ml-auto flex h-[24px] items-center gap-1 rounded-[5px] border border-[#f3f3f5] bg-[#f3f3f5] px-2.5 text-[10px] font-semibold text-[#18181a] hover:bg-white"
        >
          Save version
        </button>
        <button
          onClick={onClose}
          aria-label="Close versions"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[6px] border border-[#24242c] text-[#8a8a95] hover:text-[#f2f2f4]"
        >
          ✕
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        <p className="mb-2 text-[10px] text-[#8a8a96]">
          A version is a frozen copy of this project. Restoring one brings its layout, styles and theme back, and the
          current state stays in history so you can undo the restore.
        </p>
        {mine.length === 0 && (
          <div className="rounded-[9px] border border-dashed border-[#2a2a33] px-3 py-6 text-center text-[10.5px] text-[#8a8a96]">
            No versions saved yet. Save one before a big change.
          </div>
        )}
        <div className="flex flex-col gap-2">
          {mine.map((version) => (
            <div
              key={version.id}
              className="flex gap-2 overflow-hidden rounded-[9px] border border-[#2b2b30] bg-[#19191c] p-2"
            >
              <div className="flex-none overflow-hidden rounded-[6px] border border-[#2b2b30]">
                <Thumb project={{ ...project, ast: version.ast }} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[11px] text-[#ededf1]">{version.name}</span>
                <span className="text-[9.5px] text-[#8e8e9a]">
                  {new Date(version.at).toLocaleString()} · {countNodes(version.ast)} nodes
                </span>
                <button
                  onClick={() => onRestore(version)}
                  className="mt-auto flex h-[22px] w-[74px] items-center justify-center rounded-[4px] border border-[#2e2e37] text-[10px] text-[#d5d5dc] hover:border-[#4a4a56] hover:text-[#f2f2f4]"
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
