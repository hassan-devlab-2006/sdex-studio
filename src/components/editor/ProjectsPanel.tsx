"use client";

import type { ForgeProject } from "@/lib/ast/types";
import { countNodes } from "@/lib/ast/ops";
import { themeOf } from "@/lib/ast/theme";
import type { ForgeNode } from "@/lib/ast/types";
import { ApiConnect } from "./ApiConnect";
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

function Thumb({ project }: { project: ForgeProject }) {
  const width = 320;
  const height = 172;
  const scale = 0.42;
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

export function ProjectsPanel({
  projects,
  activeProjectId,
  onOpen,
  onNew,
  onRename,
  onDuplicate,
  onDelete,
  onClose,
  onPull,
}: {
  projects: ForgeProject[];
  activeProjectId: string;
  onOpen: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  onPull: (projectId: string, ast: ForgeNode, name?: string) => void;
}) {
  return (
    <aside aria-label="Projects" className="fixed bottom-14 left-[var(--rail-w)] top-14 z-30 flex w-[672px] flex-col border-r border-[#2b2b30] bg-[#101012] shadow-[24px_0_60px_rgba(0,0,0,0.55)]">
      <div className="flex h-12 flex-none items-center gap-3 border-b border-[#2b2b30] px-4">
        <span className="text-[12px] font-semibold tracking-[0.08em] text-[#ededf1]">PROJECTS</span>
        <span className="text-[10px] text-[#8e8e9a]">{projects.length} total</span>
        <button
          onClick={onNew}
          className="ml-auto flex h-[24px] items-center gap-1 rounded-[5px] border border-[#f3f3f5] bg-[#f3f3f5] px-2.5 text-[10px] font-semibold text-[#18181a] hover:bg-white"
        >
          + New project
        </button>
        <button
          onClick={onClose}
          aria-label="Close projects"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[6px] border border-[#24242c] text-[#8a8a95] hover:text-[#f2f2f4]"
        >
          ✕
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        <p className="mb-2 text-[10px] text-[#8a8a96]">
          Open two at once and the canvas stacks them, so a piece can move from one preview into the other.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {projects.map((project) => {
            const theme = themeOf(project);
            const active = project.id === activeProjectId;
            return (
              <div
                key={project.id}
                className={`overflow-hidden rounded-[9px] border bg-[#19191c] ${
                  active ? "border-[#4a4a56]" : "border-[#2b2b30] hover:border-[#33333d]"
                }`}
              >
                <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") onOpen(project.id); }} onClick={() => onOpen(project.id)} className="block w-full cursor-pointer text-left">
                  <span className="block w-full overflow-hidden border-b border-[#2b2b30]">
                    <Thumb project={project} />
                  </span>
                </div>
                <div className="px-2.5 py-2">
                  <input
                    defaultValue={project.name}
                    onBlur={(event) => {
                      const value = event.target.value.trim();
                      if (value && value !== project.name) onRename(project.id, value);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") (event.target as HTMLInputElement).blur();
                    }}
                    className="w-full rounded-[4px] bg-transparent text-[11px] text-[#ededf1] outline-none hover:bg-[#202025] focus:bg-[#202025]"
                  />
                  <div className="mt-1 flex items-center gap-1.5">
                    {[theme.canvas, theme.surface, theme.border, theme.text, theme.accent].map((color, index) => (
                      <span
                        key={`${color}-${index}`}
                        className="h-[9px] w-[9px] rounded-[2px] border border-[#2b2b34]"
                        style={{ background: color }}
                      />
                    ))}
                    <span className="ml-auto text-[9px] text-[#8e8e9a]">{countNodes(project.ast)} nodes</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1">
                    <button
                      onClick={() => onOpen(project.id)}
                      className="h-[20px] rounded-[4px] border border-[#24242c] px-2 text-[9.5px] text-[#b9b9c3] hover:text-[#f2f2f4]"
                    >
                      Open
                    </button>
                    <button
                      onClick={() => onDuplicate(project.id)}
                      className="h-[20px] rounded-[4px] border border-[#24242c] px-2 text-[9.5px] text-[#b9b9c3] hover:text-[#f2f2f4]"
                    >
                      Duplicate
                    </button>
                    <button
                      onClick={() => onDelete(project.id)}
                      disabled={projects.length < 2}
                      className="ml-auto h-[20px] rounded-[4px] border border-[#24242c] px-2 text-[9.5px] text-[#8a8a95] hover:text-[#f2f2f4] disabled:opacity-30"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <ApiConnect project={project} onPull={(ast) => onPull(project.id, ast)} />
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
