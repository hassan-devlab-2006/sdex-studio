"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, LoaderCircle, Play, RotateCcw, Square } from "lucide-react";
import type { ForgeProject } from "@/lib/ast/types";
import { getProjectExportFiles } from "@/lib/codegen/code-overrides";

type PreviewResponse = { url?: string; runtime?: "local" | "isolated"; stopped?: boolean; error?: string; logs?: string };

function newPreviewId(): string {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

function storeKey(projectId: string): string {
  return `sdex-studio.project-preview.${projectId}`;
}

export function ProjectRuntimePreview({ project, stopRef }: { project: ForgeProject; stopRef?: { current: (() => void) | null } }) {
  const [previewId, setPreviewId] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [runtime, setRuntime] = useState<"local" | "isolated" | null>(null);
  const [busy, setBusy] = useState<"start" | "stop" | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const [error, setError] = useState("");
  const [logs, setLogs] = useState("");
  const projectIdRef = useRef(project.id);
  const previewIdRef = useRef("");
  const stopRequestedRef = useRef(false);

  useEffect(() => {
    let id = "";
    try { id = window.sessionStorage.getItem(storeKey(project.id)) ?? ""; } catch { /* storage may be disabled */ }
    if (!/^[a-f0-9]{32}$/.test(id)) {
      id = newPreviewId();
      try { window.sessionStorage.setItem(storeKey(project.id), id); } catch { /* this tab can still run the preview */ }
    }
    setPreviewId(id);
  }, [project.id]);

  useEffect(() => { previewIdRef.current = previewId; }, [previewId]);

  async function callApi(action: "start" | "stop", id: string, files?: { path: string; content: string }[]): Promise<PreviewResponse> {
    const response = await fetch(`/api/v1/project-previews/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(action === "start" ? { action, files } : { action }),
    });
    const data = await response.json().catch(() => ({})) as PreviewResponse;
    if (!response.ok) throw Object.assign(new Error(data.error || `Preview request failed (${response.status}).`), { logs: data.logs ?? "" });
    return data;
  }

  const stopForClose = useCallback(() => {
    const id = previewIdRef.current;
    if (!id) return;
    stopRequestedRef.current = true;
    setUrl(null);
    setRuntime(null);
    setLoaded(false);
    void callApi("stop", id).catch(() => {});
  }, []);

  useEffect(() => {
    if (stopRef) stopRef.current = stopForClose;
    return () => { if (stopRef?.current === stopForClose) stopRef.current = null; };
  }, [stopForClose, stopRef]);

  useEffect(() => {
    if (projectIdRef.current === project.id) return;
    stopForClose();
    projectIdRef.current = project.id;
  }, [project.id, stopForClose]);

  async function runProject() {
    if (!previewId || busy) return;
    setBusy("start");
    setError("");
    setLogs("");
    setLoaded(false);
    stopRequestedRef.current = false;
    try {
      const files = getProjectExportFiles(project).map(({ path, content }) => ({ path, content }));
      const result = await callApi("start", previewId, files);
      if (stopRequestedRef.current || projectIdRef.current !== project.id) {
        await callApi("stop", previewId).catch(() => {});
        return;
      }
      if (!result.url) throw new Error("The preview server did not return a URL.");
      setRuntime(result.runtime ?? null);
      setUrl(result.url);
      setFrameKey((value) => value + 1);
    } catch (caught) {
      const failure = caught as Error & { logs?: string };
      setError(failure.message || "The source preview could not be started.");
      setLogs(failure.logs ?? "");
      setUrl(null);
    } finally {
      setBusy(null);
    }
  }

  async function stopProject() {
    if (!previewId || busy) return;
    setBusy("stop");
    setError("");
    try {
      await callApi("stop", previewId);
      setUrl(null);
      setRuntime(null);
      setLoaded(false);
      const nextId = newPreviewId();
      setPreviewId(nextId);
      try { window.sessionStorage.setItem(storeKey(project.id), nextId); } catch { /* next start uses the in-memory id */ }
    } catch (caught) {
      setError((caught as Error).message || "The preview could not be stopped.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="flex h-full min-h-[460px] min-w-0 flex-col bg-[var(--c-blue-6)] text-[var(--c-blue-12)]" data-testid="project-runtime-preview">
      <header className="flex min-h-[54px] flex-none flex-wrap items-center gap-2 border-b border-[#292933] bg-[var(--c-blue-7)] px-4 py-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-semibold">{url ? "Project source is running" : "Run the edited project source"}</div>
          <div className="text-[10.5px] text-[var(--c-neutral-36)]">
            {runtime === "local" ? "Running on this computer" : runtime === "isolated" ? "Running in a temporary isolated workspace" : "Uses the project files currently saved in Code"}
          </div>
        </div>
        <button type="button" onClick={runProject} disabled={!previewId || busy !== null} data-testid="runtime-preview-run" className="flex h-8 items-center gap-1.5 rounded-[7px] bg-[var(--c-indigo-6)] px-3 text-[11px] font-semibold text-white hover:bg-[var(--c-indigo-8)] disabled:cursor-wait disabled:opacity-55">
          {busy === "start" ? <LoaderCircle size={13} className="animate-spin" /> : url ? <RotateCcw size={13} /> : <Play size={13} />}
          {busy === "start" ? "Starting…" : url ? "Rebuild / refresh" : "Run edited code"}
        </button>
        {url && <button type="button" onClick={() => setFrameKey((value) => value + 1)} disabled={busy !== null} aria-label="Reload preview" title="Reload preview" className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--c-neutral-25)] text-[var(--c-neutral-41)] hover:bg-white/[.05] disabled:opacity-50"><RotateCcw size={13} /></button>}
        {url && <a href={url} target="_blank" rel="noreferrer" referrerPolicy="no-referrer" className="flex h-8 items-center gap-1.5 rounded-[7px] border border-[var(--c-neutral-25)] px-2.5 text-[11px] text-[var(--c-neutral-41)] hover:bg-white/[.05]"><ExternalLink size={13} />Open</a>}
        {url && <button type="button" onClick={stopProject} disabled={busy !== null} data-testid="runtime-preview-stop" className="flex h-8 items-center gap-1.5 rounded-[7px] border border-[var(--c-red-3)] px-2.5 text-[11px] text-[#e5a7aa] hover:bg-[#331d20] disabled:opacity-50">
          {busy === "stop" ? <LoaderCircle size={13} className="animate-spin" /> : <Square size={12} />}{busy === "stop" ? "Stopping…" : "Stop"}
        </button>}
      </header>

      {!url ? (
        <div className="flex flex-1 items-center justify-center overflow-auto p-6">
          <div className="max-w-[620px] rounded-[12px] border border-[#34313d] bg-[var(--c-blue-9)] p-5">
            <h3 className="text-[13px] font-semibold text-[#e8e3f1]">A real source preview, separate from the draggable Design canvas</h3>
            <p className="mt-2 text-[11.5px] leading-6 text-[#aaa8b3]">This runs the project&apos;s actual app code, including logic that cannot be converted into Canvas blocks. It does not turn arbitrary code into draggable Design elements; supported JSX and style edits can still sync to Design.</p>
            <p className="mt-3 text-[11px] leading-5 text-[#d0b979]">In the desktop app, project scripts run on this computer. In the hosted app, source files are copied to a temporary isolated workspace and the unlisted preview link can be opened by anyone who has it until the workspace is stopped or expires. Project code may make network requests. Run only source and dependencies you trust.</p>
            <p className="mt-3 text-[10.5px] leading-5 text-[#777682]">The preview needs a valid package.json with a scripts.dev command. Dependency installation, missing services or runtime errors are reported here.</p>
            {error && <div role="alert" data-testid="runtime-preview-error" className="mt-4 rounded-[8px] border border-[var(--c-red-3)] bg-[var(--c-red-2)] p-3 text-[11px] leading-5 text-[var(--c-red-11)]">{error}{logs && <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded bg-black/30 p-2 font-mono text-[10px] text-[#c7b7b8]">{logs}</pre>}</div>}
          </div>
        </div>
      ) : (
        <div className="relative min-h-0 flex-1 bg-white">
          {!loaded && <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/90 text-[12px] text-[#64616b]">Loading project preview…</div>}
          <iframe
            key={`${url}-${frameKey}`}
            src={url}
            title={`${project.name} running source preview`}
            data-testid="runtime-preview-frame"
            className="h-full w-full border-0 bg-white"
            sandbox="allow-scripts allow-forms allow-same-origin"
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
          />
          {error && <div role="alert" className="absolute bottom-3 left-3 right-3 z-20 rounded-[8px] border border-[var(--c-red-3)] bg-[#28191c]/95 p-3 text-[11px] text-[var(--c-red-11)]">{error}</div>}
        </div>
      )}
    </section>
  );
}
