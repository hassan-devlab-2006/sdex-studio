import { getExportFiles } from "@/lib/codegen/export-cache";
import type { ForgeProject } from "@/lib/ast/types";

/**
 * The one place a project leaves this machine: its generated React files, zipped, saved through the
 * browser's own download. The export dialog and the top bar's Download button both call this, so a
 * download from either place is the same bytes.
 */
export async function downloadProjectZip(project: ForgeProject): Promise<void> {
  const { default: JSZip } = await import("jszip");
  const files = getExportFiles(project);
  if (!files.length) throw new Error("this project has no code to download yet");
  const zip = new JSZip();
  for (const file of files) zip.file(file.path, file.content);
  // Ship the emoji, mascot, brand logo and brand photo images the code points at, so the export
  // shows them when it runs on its own.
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
  anchor.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "sdex-project"}.zip`;
  anchor.click();
  URL.revokeObjectURL(url);
}
