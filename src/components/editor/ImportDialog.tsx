"use client";

import { useEffect, useState } from "react";
import { ImportedFiles } from "./ImportedFiles";
import { sessionId } from "@/lib/persist";
import { IMPORT_FAILURES, type ImportFailure, type ImportState } from "@/lib/import/state";
import { MAX_TEMPLATE_FILE_BYTES, parseTemplateFile, type TemplateFile } from "@/lib/ast/templates/from-file";
import type { CodeFileIssue } from "@/lib/codegen/code-files";

/**
 * One entry point, three ways in: a folder that is already on the machine, a repository URL, or a
 * template file this app wrote when it downloaded one. The first two land in the same state machine,
 * and a failure offers only the recovery it is allowed; a template file is read here and opens as a
 * project, because that is what it is.
 */

type Props = { onClose: () => void; onImported: (name: string, dir: string, files: string[], codeFiles: Record<string, string>, codeFileIssues: Record<string, CodeFileIssue>, codeFilesOmitted: number, scanTruncated: boolean) => Promise<{ ok: boolean; message?: string }> | { ok: boolean; message?: string } | void; onTemplate?: (template: TemplateFile) => void };

type Loaded = { name: string; dir: string; files: string[] };

export function ImportDialog({ onClose, onImported, onTemplate }: Props) {
  const [path, setPath] = useState("");
  const [folderError, setFolderError] = useState("");
  const [url, setUrl] = useState("");
  const [branch, setBranch] = useState("");
  const [state, setState] = useState<ImportState>({ phase: "idle" });
  const [result, setResult] = useState<{ name: string; fileCount: number; framework: string | null; packageManager: string | null; truncated: boolean } | null>(null);
  const [browsing, setBrowsing] = useState<Loaded | null>(null);
  const [lastFiles, setLastFiles] = useState<string[]>([]);
  const [earlier, setEarlier] = useState<Loaded[]>([]);
  const [templateError, setTemplateError] = useState("");
  const [conversionError, setConversionError] = useState("");
  const [converting, setConverting] = useState(false);

  async function readTemplate(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !onTemplate) return;
    setTemplateError("");
    if (file.size > MAX_TEMPLATE_FILE_BYTES) {
      setTemplateError("That template is too large to open (the limit is 20 MB).");
      return;
    }
    try {
      const parsed = parseTemplateFile(await file.text());
      if ("error" in parsed) { setTemplateError(parsed.error); return; }
      onTemplate(parsed);
    } catch {
      setTemplateError("That template file could not be read.");
    }
  }

  async function chooseFolder() {
    const bridge = (window as unknown as { forgeDesktop?: { chooseProjectFolder?: () => Promise<{ ok?: boolean; canceled?: boolean; path?: string; error?: string }> } }).forgeDesktop;
    if (!bridge?.chooseProjectFolder) {
      setFolderError("Folder browsing is available in the desktop app. You can enter the folder path manually.");
      return;
    }
    setFolderError("");
    try {
      const selected = await bridge.chooseProjectFolder();
      if (selected?.path) {
        setPath(selected.path);
        setState({ phase: "idle" });
        setResult(null);
      } else if (selected?.ok === false) {
        setFolderError("Could not open the system folder picker. You can enter the folder path manually.");
      }
    } catch {
      setFolderError("Could not open the system folder picker. You can enter the folder path manually.");
    }
  }

  useEffect(() => {
    const query = new URLSearchParams({ session: sessionId(), list: "1" });
    fetch(`/api/v1/import?${query.toString()}`)
      .then((res) => res.json())
      .then((body: { imported?: Loaded[] }) => setEarlier(Array.isArray(body.imported) ? body.imported : []))
      .catch(() => setEarlier([]));
  }, []);

  async function run(kind: "folder" | "repo") {
    const source = kind === "repo" ? { kind: "repo" as const, url: url.trim(), ...(branch.trim() ? { branch: branch.trim() } : {}) } : { kind: "folder" as const, path: path.trim() };
    if (kind === "repo" && !url.trim()) return;
    if (kind === "folder" && !path.trim()) return;
    setState({ phase: kind === "repo" ? "cloning" : "loading", source, ...(kind === "repo" ? { percent: 0 } : {}) } as ImportState);
    setResult(null);
    setConversionError("");
    try {
      const res = await fetch("/api/v1/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ session: sessionId(), ...(kind === "repo" ? { kind: "repo", url: url.trim(), branch: branch.trim() } : { kind: "folder", path: path.trim() }) }),
      });
      const body = (await res.json()) as { imported?: boolean; failure?: ImportFailure; message?: string; retryable?: boolean; name?: string; dir?: string; files?: string[]; codeFiles?: Record<string, string>; codeFileIssues?: Record<string, CodeFileIssue>; codeFilesOmitted?: number; fileCount?: number; framework?: string | null; packageManager?: string | null; truncated?: boolean };
      if (body.imported) {
        setState({ phase: "done", projectId: body.dir ?? "", name: body.name ?? "Imported" });
        setResult({ name: body.name ?? "Imported", fileCount: body.fileCount ?? 0, framework: body.framework ?? null, packageManager: body.packageManager ?? null, truncated: body.truncated ?? false });
        setLastFiles(body.files ?? []);
        setConverting(true);
        try {
          const converted = await onImported(body.name ?? "Imported", body.dir ?? "", body.files ?? [], body.codeFiles ?? {}, body.codeFileIssues ?? {}, body.codeFilesOmitted ?? 0, body.truncated ?? false);
          if (converted && !converted.ok) setConversionError(converted.message ?? "The files were imported, but this project could not be turned into editable canvas blocks.");
        } catch {
          setConversionError("The files were imported, but the canvas conversion could not be completed. You can still browse the source files.");
        } finally {
          setConverting(false);
        }
        return;
      }
      const failure = (body.failure ?? "unknown") as ImportFailure;
      setState({ phase: "failed", source, failure, message: body.message ?? IMPORT_FAILURES[failure].line, retryable: body.retryable ?? IMPORT_FAILURES[failure].retryable });
    } catch {
      setState({ phase: "failed", source, failure: "network", message: IMPORT_FAILURES.network.line, retryable: true });
    }
  }

  const browsingDir = state.phase === "done" ? state.projectId : "";
  const browsingFiles = earlier.find((row) => row.dir === browsingDir)?.files ?? lastFiles;
  const busy = state.phase === "loading" || state.phase === "cloning" || converting;
  const failed = state.phase === "failed" ? state : null;

  if (browsing) return <ImportedFiles name={browsing.name} dir={browsing.dir} files={browsing.files} onClose={() => setBrowsing(null)} />;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55" role="dialog" aria-label="Bring a project in">
      <div className="w-[520px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-1)] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.6)]" data-testid="import-dialog">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[length:var(--text-base)] font-semibold text-[color:var(--fg-1)]">Bring a project in</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-[24px] w-[24px] items-center justify-center rounded-[var(--radius-sm)] text-[color:var(--fg-3)] hover:bg-[var(--bg-4)] hover:text-white">×</button>
        </div>

        <label className="mb-1 block text-[length:var(--text-xs)] text-[color:var(--fg-3)]" htmlFor="import-folder">A folder on this machine</label>
        <div className="mb-3 flex gap-2">
          <input id="import-folder" data-testid="import-folder" value={path} onChange={(e) => setPath(e.target.value)} placeholder="Choose a project folder or enter its path" className="h-[32px] min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-1)]" />
          <button type="button" disabled={busy} onClick={chooseFolder} aria-label="Browse folders on this device" className="h-[32px] shrink-0 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] px-3 text-[length:var(--text-sm)] text-[color:var(--fg-1)] hover:bg-[var(--bg-4)] disabled:opacity-40">Browse…</button>
          <button type="button" disabled={busy || !path.trim()} onClick={() => run("folder")} className="h-[32px] shrink-0 rounded-[var(--radius-sm)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] px-3 text-[length:var(--text-sm)] font-semibold text-[color:var(--bg-0)] disabled:opacity-40">Import</button>
        </div>
        {folderError && <p className="-mt-2 mb-3 text-[length:var(--text-xs)] text-[color:var(--fg-3)]" role="status">{folderError}</p>}

        <label className="mb-1 block text-[length:var(--text-xs)] text-[color:var(--fg-3)]" htmlFor="import-url">A repository</label>
        <div className="flex gap-2">
          <input id="import-url" data-testid="import-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/owner/repo" className="h-[32px] flex-1 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-1)]" />
          <input data-testid="import-branch" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="branch" className="h-[32px] w-[110px] rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-1)]" />
          <button type="button" disabled={busy || !url.trim()} onClick={() => run("repo")} className="h-[32px] rounded-[var(--radius-sm)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] px-3 text-[length:var(--text-sm)] font-semibold text-[color:var(--bg-0)] disabled:opacity-40">Clone</button>
        </div>

        <label className="mb-1 block text-[length:var(--text-xs)] text-[color:var(--fg-3)]" htmlFor="import-template">A template you downloaded</label>
        <input
          id="import-template"
          data-testid="import-template"
          type="file"
          accept="application/json,.json"
          onChange={readTemplate}
          className="mb-1 block w-full text-[length:var(--text-sm)] text-[color:var(--fg-2)] file:mr-2 file:h-[30px] file:rounded-[var(--radius-sm)] file:border file:border-[color:var(--line-2)] file:bg-[var(--bg-2)] file:px-2.5 file:text-[length:var(--text-sm)] file:text-[color:var(--fg-1)]"
        />
        {templateError && (
          <p className="mb-3 text-[length:var(--text-xs)] text-[color:var(--fg-2)]" data-testid="import-template-error" role="status" aria-live="polite" aria-atomic="true">{templateError}</p>
        )}
        {!templateError && <p className="mb-3 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">The .json beside the zip a template downloads as. It opens here as a new project.</p>}

        {busy && (
          <p className="mt-3 text-[length:var(--text-xs)] text-[color:var(--fg-2)]" data-testid="import-busy">
            {state.phase === "cloning" ? "Cloning the repository…" : converting ? "Turning the page into editable canvas blocks…" : "Reading the folder…"}
          </p>
        )}
        {failed && (
          <div className="mt-3 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2 py-1.5" data-testid="import-failed">
            <p className="text-[length:var(--text-xs)] text-[color:var(--fg-1)]">{IMPORT_FAILURES[failed.failure].line}</p>
            {failed.message && failed.message !== IMPORT_FAILURES[failed.failure].line ? (
              <p className="mt-0.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{failed.message}</p>
            ) : null}
            {failed.retryable ? (
              <button type="button" onClick={() => run(failed.source.kind === "repo" ? "repo" : "folder")} className="mt-1.5 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] px-2 py-1 text-[length:var(--text-xs)] text-[color:var(--fg-1)] hover:bg-[var(--bg-4)]">
                Try again
              </button>
            ) : (
              <p className="mt-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">This one needs a different repository or folder; trying again will not help.</p>
            )}
          </div>
        )}
        {result && (
          <div className="mt-3 flex items-center justify-between rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2 py-1.5" data-testid="import-done">
            <p className="text-[length:var(--text-xs)] text-[color:var(--fg-1)]">{result.name} is in: {result.fileCount} files{result.framework ? `, ${result.framework}` : ""}{result.packageManager ? `, ${result.packageManager}` : ""}.{result.truncated ? ` The import reached its ${result.fileCount}-file scan cap; additional paths may not be included.` : ""}</p>
            <button type="button" data-testid="import-browse" onClick={() => setBrowsing({ name: result.name, dir: browsingDir, files: browsingFiles })} className="rounded-[var(--radius-sm)] border border-[color:var(--line-2)] px-2 py-1 text-[length:var(--text-xs)] text-[color:var(--fg-1)] hover:bg-[var(--bg-4)]">Browse files</button>
          </div>
        )}
        {conversionError && (
          <p className="mt-2 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2 py-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-2)]" role="status" data-testid="import-conversion-warning">
            {conversionError} Source browsing is still available below.
          </p>
        )}
        {earlier.length > 0 && !busy && (
          <div className="mt-3" data-testid="import-earlier">
            <p className="mb-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Brought in earlier in this session</p>
            <ul className="space-y-1">
              {earlier.map((row) => (
                <li key={row.dir} className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-2)] px-2 py-1">
                  <span className="min-w-0 flex-1 truncate text-[length:var(--text-xs)] text-[color:var(--fg-1)]">{row.name}</span>
                  <span className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{row.files.length} files</span>
                  <button type="button" onClick={() => setBrowsing(row)} className="rounded-[var(--radius-sm)] border border-[color:var(--line-2)] px-2 py-0.5 text-[length:var(--text-xs)] text-[color:var(--fg-1)] hover:bg-[var(--bg-4)]">Open</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
