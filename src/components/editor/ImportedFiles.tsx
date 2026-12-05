"use client";

import { useEffect, useMemo, useState } from "react";
import { sessionId } from "@/lib/persist";

/**
 * Reading an imported project. The folder stays where it is and nothing is copied into our own
 * store, so this is a read-only view over the real files: a tree on the left, the file on the right.
 */

type Node = { name: string; path: string; dir: boolean; children: Node[] };

function buildTree(files: string[]): Node[] {
  const root: Node[] = [];
  const dirs = new Map<string, Node>();
  const dirFor = (segments: string[]): Node[] => {
    let list = root;
    let prefix = "";
    for (const segment of segments) {
      prefix = prefix ? `${prefix}/${segment}` : segment;
      let node = dirs.get(prefix);
      if (!node) {
        node = { name: segment, path: prefix, dir: true, children: [] };
        dirs.set(prefix, node);
        list.push(node);
      }
      list = node.children;
    }
    return list;
  };
  for (const file of files) {
    const parts = file.split("/");
    const name = parts.pop() ?? file;
    dirFor(parts).push({ name, path: file, dir: false, children: [] });
  }
  const sort = (list: Node[]) => {
    list.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
    for (const node of list) if (node.dir) sort(node.children);
  };
  sort(root);
  return root;
}

function Tree({ nodes, depth, active, onPick }: { nodes: Node[]; depth: number; active: string; onPick: (path: string) => void }) {
  return (
    <ul className={depth === 0 ? "" : "ml-2 border-l border-[color:var(--line-1)] pl-2"}>
      {nodes.map((node) =>
        node.dir ? (
          <li key={node.path}>
            <details open={depth < 1}>
              <summary className="cursor-pointer select-none py-[2px] text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-2)]">{node.name}</summary>
              <Tree nodes={node.children} depth={depth + 1} active={active} onPick={onPick} />
            </details>
          </li>
        ) : (
          <li key={node.path}>
            <button
              type="button"
              onClick={() => onPick(node.path)}
              data-testid="import-file"
              className={`block w-full truncate rounded-[var(--radius-sm)] px-1.5 py-[2px] text-left text-[length:var(--text-xs)] ${
                active === node.path ? "bg-[var(--bg-4)] text-[color:var(--fg-1)]" : "text-[color:var(--fg-2)] hover:bg-[var(--bg-3)]"
              }`}
              title={node.path}
            >
              {node.name}
            </button>
          </li>
        ),
      )}
    </ul>
  );
}

type Props = { name: string; dir: string; files: string[]; onClose: () => void };

export function ImportedFiles({ name, dir, files, onClose }: Props) {
  const tree = useMemo(() => buildTree(files), [files]);
  const [active, setActive] = useState(() => files.find((f) => /readme\.md$/i.test(f)) ?? files[0] ?? "");
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!active) return;
    let live = true;
    setLoading(true);
    setError(null);
    const query = new URLSearchParams({ session: sessionId(), dir, file: active });
    fetch(`/api/v1/import?${query.toString()}`)
      .then(async (res) => {
        const body = (await res.json()) as { text?: string; error?: string };
        if (!live) return;
        if (typeof body.text === "string") {
          setText(body.text);
          setError(null);
        } else {
          setText(null);
          setError(body.error ?? "That file cannot be read.");
        }
      })
      .catch(() => live && setError("Could not reach the editor server."))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [dir, active]);

  const lines = text === null ? [] : text.split("\n");

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55" role="dialog" aria-label={`${name} files`}>
      <div className="flex h-[78vh] w-[1040px] flex-col rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-1)] shadow-[0_24px_80px_rgba(0,0,0,0.6)]" data-testid="import-browser">
        <div className="flex items-center justify-between border-b border-[color:var(--line-1)] px-4 py-2.5">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[length:var(--text-base)] font-semibold text-[color:var(--fg-1)]">{name}</h2>
            <span className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
              {files.length} files · read only · {dir}
            </span>
          </div>
          <button type="button" onClick={onClose} data-testid="import-browser-close" className="h-[24px] rounded-[var(--radius-sm)] border border-[color:var(--line-2)] px-2 text-[length:var(--text-xs)] text-[color:var(--fg-2)] hover:bg-[var(--bg-4)]">
            Close
          </button>
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="w-[280px] shrink-0 overflow-auto border-r border-[color:var(--line-1)] px-2 py-2">{tree.length ? <Tree nodes={tree} depth={0} active={active} onPick={setActive} /> : <p className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">No files.</p>}</div>
          <div className="min-w-0 flex-1 overflow-auto bg-[var(--bg-0)]">
            <div className="sticky top-0 flex items-center justify-between border-b border-[color:var(--line-1)] bg-[var(--bg-1)] px-3 py-1.5">
              <span className="truncate font-mono text-[length:var(--text-xs)] text-[color:var(--fg-2)]">{active}</span>
              <span className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{loading ? "reading…" : text === null ? "" : `${lines.length} lines`}</span>
            </div>
            {error ? <p className="p-3 text-[length:var(--text-xs)] text-[color:var(--fg-2)]" data-testid="import-browser-error">{error}</p> : null}
            {text !== null ? (
              <table className="w-full border-collapse font-mono text-[length:var(--text-xs)]">
                <tbody>
                  {lines.slice(0, 4000).map((line, index) => (
                    <tr key={index}>
                      <td className="w-[1%] select-none border-r border-[color:var(--line-1)] px-2 text-right align-top text-[color:var(--fg-4)]">{index + 1}</td>
                      <td className="whitespace-pre px-3 align-top text-[color:var(--fg-1)]">{line || " "}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
