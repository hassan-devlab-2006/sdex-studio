import type { ForgeProject } from "@/lib/ast/types";
import { getProjectExportFiles, type ExportFile } from "@/lib/codegen/code-overrides";

/** Build the exact archive bytes used by download and tests; callers may supply Code-edited files. */
export async function buildProjectZip(project: ForgeProject, files: readonly ExportFile[] = getProjectExportFiles(project)): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  if (!files.length) throw new Error("this project has no code to download yet");
  const zip = new JSZip();
  for (const file of files) zip.file(file.path, file.content);
  // Ship the emoji, mascot, brand logo and brand photo images the code points at, so the export
  // shows them when it runs on its own.
  const assets = new Set<string>();
  for (const file of files) for (const match of file.content.matchAll(/\/(?:emoji|mascots|brandlogos|brandimg)\/[\w./-]+\.(?:svg|png|jpe?g|webp|gif)/g)) assets.add(match[0]);
  await Promise.all([...assets].map(async (asset) => {
    try {
      const response = await fetch(asset);
      if (response.ok) zip.file(`public${asset}`, await response.arrayBuffer());
    } catch { /* a missing asset only loses that image */ }
  }));
  return zip.generateAsync({ type: "blob" });
}

/** Save a project's generated or Code-edited files through the browser's own download. */
export async function downloadProjectZip(project: ForgeProject, files?: readonly ExportFile[]): Promise<void> {
  const blob = await buildProjectZip(project, files ?? getProjectExportFiles(project));
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "sdex-project"}.zip`;
  anchor.click();
  URL.revokeObjectURL(url);
}
