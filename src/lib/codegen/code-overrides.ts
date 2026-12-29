import type { ForgeProject } from "@/lib/ast/types";
import { getExportFiles } from "./export-cache";
import { isSafeProjectFilePath } from "./code-files";
import { stripSdexIds } from "@/lib/linked/ids";
export { isSafeProjectFilePath } from "./code-files";

export const CODE_OVERRIDES_KEY = "sdex-studio.code-overrides.v1";
export type CodeOverrides = Record<string, Record<string, string>>;
export type ExportFile = ReturnType<typeof getExportFiles>[number];

const CUSTOM_FILE_LANGUAGES: Record<string, ExportFile["language"]> = {
  tsx: "tsx", ts: "ts", jsx: "jsx", js: "js", json: "json", css: "css", md: "md", mjs: "mjs", html: "html", gitignore: "md",
};

function languageForPath(filePath: string): ExportFile["language"] | null {
  const extension = filePath.split(".").at(-1)?.toLowerCase() ?? "";
  return CUSTOM_FILE_LANGUAGES[extension] ?? (isSafeProjectFilePath(filePath) ? "md" : null);
}

export function readCodeOverrides(): CodeOverrides {
  if (typeof window === "undefined") return {};
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(CODE_OVERRIDES_KEY) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const result: CodeOverrides = {};
    for (const [projectId, files] of Object.entries(value)) {
      if (!files || typeof files !== "object" || Array.isArray(files)) continue;
      const clean: Record<string, string> = {};
      for (const [filePath, content] of Object.entries(files)) {
        if (typeof content === "string" && isSafeProjectFilePath(filePath)) clean[filePath] = content;
      }
      if (Object.keys(clean).length) result[projectId] = clean;
    }
    return result;
  } catch {
    return {};
  }
}

/** Returns false rather than claiming persistence when browser storage is unavailable or full. */
export function writeCodeOverrides(overrides: CodeOverrides): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(CODE_OVERRIDES_KEY, JSON.stringify(overrides));
    return true;
  } catch {
    return false;
  }
}

export function applyCodeOverrides(files: readonly ExportFile[], overrides: Record<string, string> = {}): ExportFile[] {
  const knownPaths = new Set(files.map((file) => file.path));
  const replaced = files.map((file) => ({
    ...file,
    content: Object.prototype.hasOwnProperty.call(overrides, file.path) ? overrides[file.path]! : file.content,
  }));
  for (const [filePath, content] of Object.entries(overrides)) {
    if (knownPaths.has(filePath) || typeof content !== "string" || !isSafeProjectFilePath(filePath)) continue;
    const language = languageForPath(filePath);
    if (language) replaced.push({ path: filePath, language, content });
  }
  return replaced;
}

export function getProjectExportFiles(project: ForgeProject, overrides?: Record<string, string>): ExportFile[] {
  const projectFiles = overrides ?? project.codeFiles ?? readCodeOverrides()[project.id] ?? {};
  // A person can paste their own source over a file, and that source can have come from the running app,
  // so the ids are taken out again on the way past - the export is the last place they could leave.
  return applyCodeOverrides(getExportFiles(project), projectFiles).map((file) => ({
    ...file,
    content: stripSdexIds(file.content),
  }));
}
