export const MAX_CODE_FILES_PER_PROJECT = 4000;
export const MAX_CODE_FILE_BYTES = 1_000_000;
export const MAX_CODE_BYTES_PER_PROJECT = 2_500_000;
export const MAX_CODE_BYTES_PER_SESSION = 3_000_000;
export const MAX_CODE_ISSUE_PATH_BYTES = 1_000_000;

/**
 * Code files are explicit project data, not a scan of SDEX's local runtime/session directories.
 * Keep every user-chosen name and extension (including dotfiles and secrets); only reject paths
 * that can escape the project or cannot be represented consistently in a project ZIP.
 */
export function isSafeProjectFilePath(filePath: string): boolean {
  if (!filePath || filePath.length > 500 || filePath.startsWith("/") || filePath.includes("\\") || /[\u0000-\u001f\u007f]/.test(filePath)) return false;
  const parts = filePath.split("/");
  return parts.every((part) =>
    Boolean(part)
    && part !== "."
    && part !== ".."
    && part.length <= 180
    && !/[<>:"|?*]/.test(part)
    && !/[ .]$/.test(part),
  );
}

/** A safe relative path for showing an imported file even when its name cannot go in a ZIP. */
export function isSafeProjectFileReference(filePath: string): boolean {
  // References are labels only (never opened or exported), so a POSIX filename containing a
  // backslash can remain visible even though it is not a portable editable/export path.
  if (!filePath || filePath.length > 500 || filePath.startsWith("/") || /[\u0000-\u001f\u007f]/.test(filePath)) return false;
  return filePath.split("/").every((part) => Boolean(part) && part !== "." && part !== ".." && part.length <= 180);
}

export type CodeFileIssue = "binary" | "invalid-utf8" | "unreadable" | "file-too-large" | "project-limit" | "unsupported-path";
const CODE_FILE_ISSUES = new Set<CodeFileIssue>(["binary", "invalid-utf8", "unreadable", "file-too-large", "project-limit", "unsupported-path"]);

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
    Object.defineProperty(files, filePath, { value: content, enumerable: true, configurable: true, writable: true });
  }
  return { files, bytes };
}

/** Preserve paths that are visible in an import but cannot safely be edited or exported as text. */
export function sanitizeProjectCodeIssues(value: unknown): Record<string, CodeFileIssue> | null {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > MAX_CODE_FILES_PER_PROJECT) return null;
  const issues: Record<string, CodeFileIssue> = {};
  let pathBytes = 0;
  for (const [filePath, issue] of entries) {
    if (!isSafeProjectFileReference(filePath) || typeof issue !== "string" || !CODE_FILE_ISSUES.has(issue as CodeFileIssue)) return null;
    pathBytes += new TextEncoder().encode(filePath).byteLength;
    if (pathBytes > MAX_CODE_ISSUE_PATH_BYTES) return null;
    Object.defineProperty(issues, filePath, { value: issue as CodeFileIssue, enumerable: true, configurable: true, writable: true });
  }
  return issues;
}
