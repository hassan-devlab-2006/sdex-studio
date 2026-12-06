"use client";

/**
 * The parts of the editor that have to redraw when the selection changes, and nothing else.
 *
 * These used to be written straight into the editor's own render, which is why a click on a block
 * re-rendered the whole shell: both previews, the layer tree and every panel. Each of them
 * subscribes to the selection store itself now, so a click redraws the strip, the right panel and
 * the block that gained or lost the highlight, and the rest of the editor does not render at all.
 */

import { createContext, useContext } from "react";
import type { ForgeNode, ForgeProject, Selection } from "@/lib/ast/types";
import { collectColors, findParent } from "@/lib/ast/ops";
import { isGroupNode } from "@/lib/ast/group";
import { useHasSelection, useSelectionState } from "@/lib/editor/selectionStore";
import type { PreviewHandlers } from "./Preview";
import { SelectionBar } from "./SelectionBar";
import { SelectionActionBar } from "./SelectionActionBar";
import { PropertiesPanel } from "./PropertiesPanel";
import { QuickEdit } from "./QuickEdit";

/** What the selection-driven parts of the editor need from the editor. Stable identity; reads the latest render. */
export type EditorApi = {
  projects: ForgeProject[];
  activeProject: ForgeProject;
  home: boolean;
  previewOpen: boolean;
  mobile: boolean;
  qeOpen: boolean;
  rightW: number;
  editSession: { projectId: string; nodeId: string } | null;
  projectOf: (projectId: string | null | undefined) => ForgeProject | null;
  nodeOf: (nodeId: string | null | undefined) => ForgeNode | null;
  nodesFor: (ids: string[]) => ForgeNode[];
  setQeOpen: (next: boolean | ((current: boolean) => boolean)) => void;
  setSelection: (selection: Selection) => void;
  setStyle: (key: string, value: string) => void;
  setStyleDeep: (key: string, value: string, deep: boolean) => void;
  setProp: (key: string, value: string) => void;
  setName: (value: string) => void;
  moveSelected: (direction: -1 | 1) => void;
  moveGroup: (direction: -1 | 1) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  removeWithGhost: () => void;
  replaceSelectedImage: (file: File) => void;
  handlersFor: (projectId: string) => PreviewHandlers;
  resizePanel: (side: "left" | "right") => (event: React.PointerEvent) => void;
  /** Opens or closes the agent pane: the Agent tab beside Style in the right rail. */
  toggleAgent: () => void;
};

const EditorApiContext = createContext<EditorApi | null>(null);

export function EditorApiProvider({ api, children }: { api: EditorApi; children: React.ReactNode }) {
  return <EditorApiContext.Provider value={api}>{children}</EditorApiContext.Provider>;
}

function useEditorApi(): EditorApi {
  const api = useContext(EditorApiContext);
  if (!api) throw new Error("selection slots must render inside the editor");
  return api;
}

/** The block strip in the canvas toolbar. Renders nothing when the selection is the page itself. */
export function SelectionActionsSlot() {
  const api = useEditorApi();
  const { selection, multi } = useSelectionState();
  const node = selection ? api.nodeOf(selection.nodeId) : null;
  if (!selection || !node || api.home || api.previewOpen || node.type === "Page") return null;
  return (
    <SelectionBar
      nodeId={node.id}
      canEdit={typeof node.props.text === "string"}
      isImage={node.type === "Image"}
      onPickImage={(file) => void api.replaceSelectedImage(file)}
      gone={false}
      onRestoreGone={() => {}}
      canGroup={multi.length > 1}
      onGroup={api.groupSelected}
      groupCount={multi.length}
      canUngroup={isGroupNode(node)}
      onUngroup={api.ungroupSelected}
      onEdit={() => api.setQeOpen((v) => !v)}
      onRemove={api.removeWithGhost}
      onAdd={api.duplicateSelected}
      onUp={() => api.moveSelected(-1)}
      onDown={() => api.moveSelected(1)}
      onGrab={() => api.handlersFor(selection.projectId).onNodeDragStart(node.id)}
      onGrabEnd={() => api.handlersFor(selection.projectId).onDragEnd()}
    />
  );
}

/** The right column: the properties panel, and the action bar that follows the selected block. */
export function RightPanelSlot() {
  const api = useEditorApi();
  const { selection, multi } = useSelectionState();
  const node = selection ? api.nodeOf(selection.nodeId) : null;
  const nodes = api.nodesFor(selection ? [selection.nodeId, ...multi] : []);
  return (
    <>
      <PropertiesPanel
        width={api.rightW}
        onResizeStart={api.resizePanel("right")}
        node={node ?? api.activeProject.ast}
        nodes={nodes}
        selectionLabel={node ? undefined : "page"}
        documentLabel={`${api.activeProject.name} / ${String(api.activeProject.ast.props.view ?? "") || "Home"}`}
        pageName={String(api.activeProject.ast.props.view ?? "") || "Home"}
        onStyle={api.setStyle}
        onProp={api.setProp}
        onName={api.setName}
        onDelete={api.deleteSelected}
        onDuplicate={api.duplicateSelected}
        onMove={api.moveSelected}
        onGroup={api.groupSelected}
        canGroup={multi.length > 1}
        editing={!!api.editSession && !!node && api.editSession.nodeId === node.id}
        onAgent={api.toggleAgent}
      />
      {node && !api.home && !api.previewOpen && node.type !== "Page" && (
        <SelectionActionBar
          nodeId={node.id}
          canGroup={multi.length > 1}
          canUngroup={isGroupNode(node)}
          editing={api.qeOpen}
          onEdit={() => api.setQeOpen((v) => !v)}
          onDuplicate={api.duplicateSelected}
          onGroup={api.groupSelected}
          onUngroup={api.ungroupSelected}
          onUp={() => api.moveSelected(-1)}
          onDown={() => api.moveSelected(1)}
          onMore={api.removeWithGhost}
        />
      )}
    </>
  );
}

/** The block's own quick editor, in the canvas. */
export function QuickEditSlot() {
  const api = useEditorApi();
  const { selection } = useSelectionState();
  const node = selection ? api.nodeOf(selection.nodeId) : null;
  if (!selection || !node || api.home || api.previewOpen) return null;
  if (!(api.mobile || api.qeOpen || node.type === "Page")) return null;
  const project = api.projectOf(selection.projectId);
  return (
    <QuickEdit
      mobile={api.mobile}
      node={node}
      parent={project ? findParent(project.ast, node.id) : null}
      projectColors={collectColors(api.activeProject.ast, 8)}
      onStyle={api.setStyleDeep}
      onName={api.setName}
      onProp={api.setProp}
      onMoveElement={api.moveSelected}
      onMoveGroup={api.moveGroup}
      onSelectParent={() => {
        const parent = project ? findParent(project.ast, node.id) : null;
        if (parent) api.setSelection({ projectId: selection.projectId, nodeId: parent.id });
      }}
      onDuplicate={api.duplicateSelected}
      onDelete={api.deleteSelected}
      onClose={() => {
        api.setQeOpen(false);
        api.setSelection(null);
      }}
    />
  );
}

/** The dashed slot that puts a removed block back. It belongs to the editor, but only shows with nothing selected. */
export function GhostSlot({ children }: { children: React.ReactNode }) {
  const hasSelection = useHasSelection();
  const api = useEditorApi();
  if (hasSelection || api.home) return null;
  return <>{children}</>;
}
