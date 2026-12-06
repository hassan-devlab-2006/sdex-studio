"use client";

import { TEMPLATE_CATALOG } from "@/lib/ast/templates/catalog";
import { loadTemplateBuild } from "@/lib/ast/templates/loaders";
import type { ForgeProject } from "@/lib/ast/types";
import { getExportFiles } from "./export-cache";

/**
 * Downloading a template, not opening one.
 *
 * The gallery's normal pick puts a template into a project. This is the other intent: the person
 * wants the thing on their disk. One action writes two files from the same build of the same
 * template, so what lands is always the template they clicked:
 *
 *   <name>.zip   the generated React project, with every image its code points at
 *   <name>.json  the template's own tree, which the app can take back later
 *
 * The zip carries the same template.json at its root, so a blocked second download still leaves the
 * tree on disk inside the zip.
 */

export type TemplateDownload = { name: string; files: number; images: number; bytes: number; missing: string[] };

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "template";

const ASSET = /\/(?:emoji|mascots|brandlogos|brandimg|characters|brandfonts)\/[\w./-]+\.(?:svg|png|jpe?g|webp|gif)/g;

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoking immediately can cancel the download in Safari; a tick is enough for the rest.
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function downloadTemplate(id: string): Promise<TemplateDownload | null> {
  const meta = TEMPLATE_CATALOG.find((template) => template.id === id);
  const build = await loadTemplateBuild(id);
  if (!meta || !build) return null;

  const project: ForgeProject = { id: `tpl-${id}`, name: meta.name, ast: build() };
  const files = getExportFiles(project);

  const tree = {
    format: "sdex-studio/template",
    version: 1,
    id,
    name: meta.name,
    category: meta.category,
    tree: project.ast,
  };

  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const file of files) zip.file(file.path, file.content);
  zip.file("template.json", JSON.stringify(tree, null, 2));

  const wanted = new Set<string>();
  for (const file of files) for (const hit of file.content.matchAll(ASSET)) wanted.add(hit[0]);

  const missing: string[] = [];
  let images = 0;
  await Promise.all([...wanted].map(async (asset) => {
    try {
      const response = await fetch(asset);
      if (!response.ok) { missing.push(asset); return; }
      zip.file(`public${asset}`, await response.arrayBuffer());
      images += 1;
    } catch {
      missing.push(asset);
    }
  }));

  const blob = await zip.generateAsync({ type: "blob" });
  save(blob, `${slug(meta.name)}.zip`);
  save(new Blob([JSON.stringify(tree, null, 2)], { type: "application/json" }), `${slug(meta.name)}.json`);

  return { name: meta.name, files: files.length, images, bytes: blob.size, missing };
}
