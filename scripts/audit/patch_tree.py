import re

p = 'src/components/editor/ControlsPanel.tsx'
s = open(p).read()

# 1. swap the DndContext block for a react-arborist Tree
start = s.index('              <DndContext\n')
end = s.index('              </DndContext>\n') + len('              </DndContext>\n')

new_tree = '''              <Tree<LayerItem>
                key={`${activeProject.id}:${needle}`}
                data={layerData}
                idAccessor="id"
                childrenAccessor="children"
                openByDefault
                rowHeight={26}
                indent={12}
                width="100%"
                height={treeHeight}
                disableMultiSelection
                disableDrag={(item) => item.type === "Page"}
                disableDrop={({ parentNode }) => {
                  const type = parentNode?.data?.type;
                  return !type || !ELEMENTS[type]?.container;
                }}
                selection={selection?.projectId === activeProject.id ? selection.nodeId : undefined}
                onSelect={(nodes) => {
                  const picked = nodes[0];
                  if (picked) onSelectNode(picked.id);
                }}
                onMove={({ dragIds, parentId, index }) => {
                  const moved = dragIds[0];
                  if (!moved) return;
                  onReorderNode(moved, parentId ?? activeProject.ast.id, index);
                }}
                renderDragPreview={({ dragIds }) => {
                  const node = dragIds[0] ? findById(activeProject.ast, dragIds[0]) : null;
                  return (
                    <div className="flex h-[26px] items-center gap-1.5 rounded-[6px] border border-[#4a4a58] bg-[#28282e] px-2 text-[11.5px] text-[#f2f2f4] shadow-[0_12px_30px_rgba(0,0,0,0.6)]">
                      <Icon name={node ? ELEMENTS[node.type]?.icon ?? "box" : "box"} size={11} className="text-[#9a9aa6]" />
                      <span className="max-w-[160px] truncate">{node?.name ?? "Layer"}</span>
                      <span className="font-mono text-[9px] text-[#8c8c98]">{(node?.type ?? "").toLowerCase()}</span>
                    </div>
                  );
                }}
              >
                {LayerNode}
              </Tree>
'''
s = s[:start] + new_tree + s[end:]

# 2. replace findByNameOrId + LayerRow (they run to EOF) with the arborist node renderer
cut = s.index('function findByNameOrId(')
s = s[:cut] + '''type LayerItem = { id: string; name: string; type: string; children: LayerItem[] };

function toLayerItem(node: ForgeNode): LayerItem {
  return { id: node.id, name: node.name, type: node.type, children: node.children.map(toLayerItem) };
}

function findById(root: ForgeNode, id: string): ForgeNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const hit = findById(child, id);
    if (hit) return hit;
  }
  return null;
}

function LayerNode({ node, style, dragHandle }: NodeRendererProps<LayerItem>) {
  const selected = node.isSelected;
  const icon = ELEMENTS[node.data.type]?.icon ?? "box";
  const draggable = node.data.type !== "Page";

  return (
    <div style={style}>
      <div
        className={`group flex h-[26px] items-center gap-1.5 rounded-[5px] pr-1.5 text-[11.5px] ${
          selected ? "bg-[#28282e] text-[#f2f2f4] shadow-[inset_0_0_0_1px_#2f2f39]" : "text-[#b9b9c3] hover:bg-[#202025]"
        }`}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            if (!node.isLeaf) node.toggle();
          }}
          aria-label={node.isOpen ? "Collapse layer" : "Expand layer"}
          className={`flex w-[10px] justify-center text-[8px] text-[#8c8c98] ${node.isLeaf ? "opacity-0" : ""}`}
        >
          {node.isOpen ? "\u25be" : "\u25b8"}
        </button>
        <div
          ref={draggable ? dragHandle : undefined}
          aria-label={draggable ? `Drag ${node.data.name} to reorder` : undefined}
          className={`flex h-[18px] w-[14px] flex-none items-center justify-center rounded-[3px] text-[#8a8a96] ${
            draggable ? "cursor-grab hover:bg-[#2a2a30]" : ""
          }`}
        >
          <Icon name={icon} size={12} className={selected ? "text-[#d5d5dc]" : "text-[#8a8a96]"} />
        </div>
        <span title={node.data.name} className="flex-1 truncate text-left">
          {node.data.name}
        </span>
        <span className="font-mono text-[9px] text-[#8c8c98] group-hover:text-[#8a8a96]">{node.data.type.toLowerCase()}</span>
      </div>
    </div>
  );
}
'''

open(p, 'w').write(s)
print('done', len(s.splitlines()))
