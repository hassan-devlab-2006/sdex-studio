"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { getExportFiles } from "@/lib/codegen/export-cache";
import { validateProject } from "@/lib/ast/validate";
import type { ForgeProject } from "@/lib/ast/types";
import { Icon } from "./Icon";
import { Dialog, DialogContent } from "../ui/primitives";

export function ExportDialog({ project: live, onClose, docked = false }: { project: ForgeProject; onClose: () => void; docked?: boolean }) {
  // Docked viewer stays open while the user edits, so it follows the live project tree.
  const project = useDeferredValue(live);
  const report = useMemo(() => validateProject(project), [project]);
  const files = useMemo(() => getExportFiles(project), [project]);
  const [activePath, setActivePath] = useState(files[0]?.path ?? "");
  const [copied, setCopied] = useState(false);
  const current = files.find((file) => file.path === activePath) ?? files[0];

  async function copyFile() {
    if (!current) return;
    await navigator.clipboard.writeText(current.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  async function downloadZip() {
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    for (const file of files) zip.file(file.path, file.content);
    // Ship the emoji, mascot, brand logo and brand photo images the code points at, so the export shows them when run on its own.
    const assets = new Set<string>();
    for (const file of files) for (const m of file.content.matchAll(/\/(?:emoji|mascots|brandlogos|brandimg)\/[\w./-]+\.(?:svg|png|jpe?g|webp|gif)/g)) assets.add(m[0]);
    await Promise.all([...assets].map(async (a) => {
      try {
        const res = await fetch(a);
        if (res.ok) zip.file(`public${a}`, await res.arrayBuffer());
      } catch { /* a missing asset only loses that image */ }
    }));
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.zip`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const body = (
    <>
        <div className="flex h-[52px] flex-none items-center gap-3 border-b border-[#2b2b30] px-4">
          <Icon name="export" size={15} className="text-[#b9b9c3]" />
          <div>
            <div className="text-[12.5px] font-medium text-[#f2f2f4]">{docked ? "Project code (live)" : "Export project"}</div>
            <div className="text-[10px] text-[#8a8a96]">
              {project.name} · React + TypeScript + Tailwind
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={downloadZip}
              className="flex h-[30px] items-center gap-1.5 rounded-[6px] border border-[#f3f3f5] bg-[#f3f3f5] px-3 text-[11.5px] font-semibold text-[#18181a] hover:bg-white"
            >
              <Icon name="save" size={12} strokeWidth={1.9} />
              Download .zip
            </button>
            <button
              onClick={onClose}
              className="flex h-[30px] w-[30px] items-center justify-center rounded-[6px] border border-[#24242c] text-[#8a8a95] hover:text-[#f2f2f4]"
              aria-label="Close export"
            >
              <Icon name="close" size={13} />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          <div className={`${docked ? "w-[170px]" : "w-[250px]"} flex-none overflow-y-auto border-r border-[#2b2b30] py-2`}>
            {files.map((file) => (
              <button
                key={file.path}
                onClick={() => setActivePath(file.path)}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left font-mono text-[10.5px] ${
                  file.path === activePath ? "bg-[#242429] text-[#f2f2f4]" : "text-[#8a8a95] hover:bg-[#1f1f24]"
                }`}
              >
                <span className="text-[8px] text-[#8c8c98]">{file.language.toUpperCase()}</span>
                <span className="truncate">{file.path}</span>
              </button>
            ))}
          </div>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-[38px] flex-none items-center gap-2 border-b border-[#2b2b30] px-4">
              <span className="font-mono text-[10.5px] text-[#b9b9c3]">{current?.path}</span>
              <span className="text-[9px] text-[#8c8c98]">{current?.content.split("\n").length} lines</span>
              <button
                onClick={copyFile}
                className="ml-auto flex h-[24px] items-center gap-1.5 rounded-[5px] border border-[#24242c] px-2 text-[10px] text-[#b9b9c3] hover:text-[#f2f2f4]"
              >
                <Icon name={copied ? "check" : "copy"} size={11} />
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="flex-1 overflow-auto bg-[#161618] p-4 font-mono text-[11px] leading-[1.7] text-[#c9c9d2]">
              {current?.content}
            </pre>
          </div>
        </div>

        <div className="flex h-[42px] flex-none items-center gap-2 border-t border-[#2b2b30] px-4 text-[10px] text-[#8e8e9a]">
          Generated from the AST: routed pages, layout, styles and tokens. Single-page sites also split each top-level section into its own file in components/. No runtime dependency on SDEX Studio.
          {!report.ok && (
            <span className="ml-auto text-[#8a8a95]">{report.issues.length} unsafe value(s) neutralised</span>
          )}
        </div>
    </>
  );

  if (docked) {
    return (
      <div data-testid="code-viewer" className="pointer-events-none fixed bottom-[58px] right-[58px] top-[58px] z-40 flex w-[min(660px,60vw)]">
        <div className="pointer-events-auto flex h-full w-full flex-col overflow-hidden rounded-xl border border-[#232329] bg-[#19191b] shadow-[0_40px_120px_rgba(0,0,0,0.7)]">
          {body}
        </div>
      </div>
    );
  }

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        label={`Export ${project.name}`}
        description="Every file of this project as React, TypeScript and Tailwind code. Escape closes this."
        width="1040px"
      >
        <div data-testid="export-dialog" className="flex h-[680px] flex-col overflow-hidden">
          {body}
        </div>
      </DialogContent>
    </Dialog>
  );
}
