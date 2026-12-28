"use client";

import type { ForgeProject } from "@/lib/ast/types";
import { countNodes } from "@/lib/ast/ops";
import { themeOf } from "@/lib/ast/theme";
import type { ForgeNode } from "@/lib/ast/types";
import { ApiConnect } from "./ApiConnect";
import { PreviewFrame, type PreviewHandlers } from "./Preview";
import { MAX_OPEN_PROJECTS } from "@/lib/editor/openProjects";

const NOOP: PreviewHandlers = {
  selectedId: null,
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
  openProjectIds,
  activeProjectId,
  onOpen,
  onNew,
  onImport,
  onRename,
  onDuplicate,
  onDelete,
  onClose,
  onPull,
}: {
  projects: ForgeProject[];
  openProjectIds: string[];
  activeProjectId: string;
  onOpen: (id: string) => void;
  onNew: () => void;
  onImport: () => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  onPull: (projectId: string, ast: ForgeNode, name?: string) => void;
}) {
  return (
    <aside aria-label="Projects" className="fixed bottom-14 start-[var(--rail-w)] top-14 z-30 flex w-[672px] flex-col border-e border-[color:var(--line-1)] bg-[var(--bg-0)] shadow-[24px_0_60px_rgba(0,0,0,0.55)] rtl:shadow-[-24px_0_60px_rgba(0,0,0,0.55)]">
      <div className="flex h-12 flex-none items-center gap-3 border-b border-[color:var(--line-1)] px-4">
        <span className="text-[length:var(--text-sm)] font-semibold tracking-[0.08em] text-[color:var(--fg-1)]">PROJECTS</span>
        <span className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{projects.length} total · {openProjectIds.length}/{MAX_OPEN_PROJECTS} on canvas</span>
        <button
          onClick={onImport}
          data-testid="import-project"
          className="ml-auto flex h-[24px] items-center gap-1 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] px-2.5 text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-1)] hover:bg-[var(--bg-4)]"
        >
          Import
        </button>
        <button
          onClick={onNew}
          className="flex h-[24px] items-center gap-1 rounded-[var(--radius-sm)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] px-2.5 text-[length:var(--text-xs)] font-semibold text-[color:var(--bg-0)] hover:bg-white"
        >
          + New project
        </button>
        <button
          onClick={onClose}
          aria-label="Close projects"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
        >
          ✕
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        <p className="mb-2 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
          Open up to {MAX_OPEN_PROJECTS} previews. At capacity, the oldest preview closes from the canvas but its project stays here. Drag parts between open previews.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {projects.map((project) => {
            const theme = themeOf(project);
            const active = project.id === activeProjectId;
            const onCanvas = openProjectIds.includes(project.id);
            return (
              <div
                key={project.id}
                className={`overflow-hidden rounded-[var(--radius-md)] border bg-[var(--bg-2)] ${
                  active ? "border-[color:var(--line-3)]" : "border-[color:var(--line-1)] hover:border-[color:var(--line-2)]"
                }`}
              >
                <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") onOpen(project.id); }} onClick={() => onOpen(project.id)} className="block w-full cursor-pointer text-left">
                  <span className="block w-full overflow-hidden border-b border-[color:var(--line-1)]">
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
                    className="w-full rounded-[var(--radius-sm)] bg-transparent text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none hover:bg-[var(--bg-3)] focus:bg-[var(--bg-3)]"
                  />
                  <div className="mt-1 flex items-center gap-1.5">
                    {[theme.canvas, theme.surface, theme.border, theme.text, theme.accent].map((color, index) => (
                      <span
                        key={`${color}-${index}`}
                        className="h-[9px] w-[9px] rounded-[2px] border border-[color:var(--line-1)]"
                        style={{ background: color }}
                      />
                    ))}
                    {onCanvas && <span className="ml-auto rounded-full border border-[color:var(--line-2)] px-1.5 py-[1px] text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{active ? "Active" : "On canvas"}</span>}
                    <span className={`${onCanvas ? "" : "ml-auto"} text-[length:var(--text-xs)] text-[color:var(--fg-3)]`}>{countNodes(project.ast)} nodes</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1">
                    <button
                      onClick={() => onOpen(project.id)}
                      className="h-[20px] rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] px-2 text-[length:var(--text-xs)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]"
                    >
                      {onCanvas ? "Focus" : "Open in canvas"}
                    </button>
                    <button
                      onClick={() => onDuplicate(project.id)}
                      className="h-[20px] rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] px-2 text-[length:var(--text-xs)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]"
                    >
                      Duplicate
                    </button>
                    <button
                      onClick={() => onDelete(project.id)}
                      disabled={projects.length < 2}
                      className="ml-auto h-[20px] rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] px-2 text-[length:var(--text-xs)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)] disabled:opacity-30"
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
