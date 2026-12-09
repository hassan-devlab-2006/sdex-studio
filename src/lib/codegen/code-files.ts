const TEXT_FILE_EXTENSIONS = new Set([
  "cjs", "css", "env", "example", "gitignore", "html", "js", "json", "jsonc", "jsx",
  "md", "mjs", "sh", "sql", "svg", "toml", "ts", "tsx", "txt", "xml", "yaml", "yml",
]);
const TEXT_FILE_NAMES = new Set(["dockerfile", "license", "makefile", "procfile"]);

export const MAX_CODE_FILES_PER_PROJECT = 256;
export const MAX_CODE_FILE_BYTES = 512_000;
export const MAX_CODE_BYTES_PER_PROJECT = 1_200_000;
export const MAX_CODE_BYTES_PER_SESSION = 1_500_000;

/** Accept only project-relative text paths; exclude traversal and generated/vendor trees. */
export function isSafeProjectFilePath(filePath: string): boolean {
  if (!filePath || filePath.length > 180 || filePath.startsWith("/") || filePath.includes("\\") || /[\u0000-\u001f]/.test(filePath)) return false;
  const parts = filePath.split("/");
  if (parts.some((part) => !part || part === "." || part === ".." || !/^[A-Za-z0-9._-]+$/.test(part))) return false;
  if (parts.some((part) => [".git", "node_modules", ".next"].includes(part.toLowerCase()))) return false;
  const fileName = parts.at(-1)!.toLowerCase();
  const extension = fileName.split(".").at(-1) ?? "";
  return TEXT_FILE_EXTENSIONS.has(extension) || TEXT_FILE_NAMES.has(fileName);
}

export type SanitizedProjectCodeFiles = { files: Record<string, string>; bytes: number };

/** Validate the complete source-file map atomically before it enters a saved project. */
export function sanitizeProjectCodeFiles(value: unknown): SanitizedProjectCodeFiles | null {
  if (value === undefined) return { files: {}, bytes: 0 };
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > MAX_CODE_FILES_PER_PROJECT) return null;
  const files: Record<string, string> = {};
  let bytes = 0;
  for (const [filePath, content] of entries) {
    if (!isSafeProjectFilePath(filePath) || typeof content !== "string") return null;
    const fileBytes = new TextEncoder().encode(content).byteLength;
    if (fileBytes > MAX_CODE_FILE_BYTES) return null;
    bytes += fileBytes;
    if (bytes > MAX_CODE_BYTES_PER_PROJECT) return null;
    files[filePath] = content;
  }
  return { files, bytes };
}
