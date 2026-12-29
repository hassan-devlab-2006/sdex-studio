"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, LoaderCircle, Play, RotateCcw, Square } from "lucide-react";
import type { ForgeProject } from "@/lib/ast/types";
import { linkedPreviewState, previewSourcesFor } from "@/lib/linked/preview";
import { folderBridge } from "@/lib/linked/bridge";
import { isSdexClick } from "@/lib/linked/click";

export type NodeClickResult = { ok: true; file: string; nodePath: string } | { ok: false; message: string };

type PreviewResponse = { url?: string; runtime?: "local" | "isolated"; stopped?: boolean; error?: string; logs?: string };

function newPreviewId(): string {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

function storeKey(projectId: string): string {
  return `sdex-studio.project-preview.${projectId}`;
}

export function ProjectRuntimePreview({
  project,
  stopRef,
  onNodeClick,
  onNodeEdit,
}: {
  project: ForgeProject;
  stopRef?: { current: (() => void) | null };
  /** A click inside the running page, already checked to come from this preview's own origin. */
  onNodeClick?: (id: string | null) => NodeClickResult;
  /** Write one text edit to the node the click pointed at. */
  onNodeEdit?: (id: string, text: string) => Promise<{ ok: boolean; message?: string }>;
}) {
  const [previewId, setPreviewId] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [runtime, setRuntime] = useState<"local" | "isolated" | null>(null);
  const [busy, setBusy] = useState<"start" | "stop" | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const [error, setError] = useState("");
  const [logs, setLogs] = useState("");
  const [note, setNote] = useState("");
  const [clickNotice, setClickNotice] = useState("");
  // What this preview can do, decided before anything runs: a linked folder needs the shell that owns it.
  const linkedState = useMemo(() => linkedPreviewState({ folderPath: project.folderPath, hasShell: Boolean(folderBridge()) }), [project.folderPath]);
  const [editTarget, setEditTarget] = useState<{ id: string; file: string; nodePath: string } | null>(null);
  const [editText, setEditText] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState("");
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

  async function callApi(action: "start" | "stop", id: string, files?: { path: string; content: string }[], linkBridge = false): Promise<PreviewResponse> {
    const response = await fetch(`/api/v1/project-previews/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      // linkBridge asks the preview proxy to let a click name the element it landed on; only a project
      // whose files carry ids can answer that, so only a linked folder asks for it.
      body: JSON.stringify(action === "start" ? { action, files, linkBridge } : { action }),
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

  /**
   * Clicks from the running page.
   *
   * The preview is another origin, so a message is all that can cross - and anything can send one. It
   * has to come from this preview's own origin and have the shape of a click; everything else is
   * ignored without a word. A click that resolves opens the edit bar; one that does not says why, in
   * the preview, and writes nothing.
   */
  useEffect(() => {
    if (!url || !onNodeClick) return;
    let origin: string;
    try {
      origin = new URL(url).origin;
    } catch {
      return;
    }
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin) return;
      if (!isSdexClick(event.data)) return;
      const result = onNodeClick(event.data.id);
      if (!result.ok) {
        setEditTarget(null);
        setClickNotice(result.message);
        return;
      }
      setClickNotice("");
      setEditError("");
      setEditText("");
      setEditTarget({ id: event.data.id ?? "", file: result.file, nodePath: result.nodePath });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [url, onNodeClick]);

  async function saveEdit() {
    if (!editTarget || !onNodeEdit || editBusy) return;
    setEditBusy(true);
    setEditError("");
    try {
      const result = await onNodeEdit(editTarget.id, editText);
      if (!result.ok) {
        setEditError(result.message ?? "The edit could not be written.");
        return;
      }
      setEditTarget(null);
      setEditText("");
    } finally {
      setEditBusy(false);
    }
  }

  async function runProject() {
    if (!previewId || busy) return;
    setBusy("start");
    setError("");
    setLogs("");
    setNote("");
    setLoaded(false);
    stopRequestedRef.current = false;
    try {
      // A linked project previews its folder, not the export: the files on disk are the app.
      const sources = await previewSourcesFor(project);
      setNote(sources.note ?? "");
      const result = await callApi("start", previewId, sources.files, sources.fromFolder);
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
          {linkedState.line && (
            <div data-testid="linked-preview-state" data-mode={linkedState.mode} className="mt-1 max-w-[560px] text-[10.5px] leading-4 text-[#d0b979]">{linkedState.line}</div>
          )}
          {note && <div data-testid="runtime-preview-note" className="text-[10.5px] text-[#d0b979]">{note}</div>}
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
          {clickNotice && (
            <div role="status" data-testid="preview-click-notice" className="absolute bottom-3 left-3 right-3 z-20 rounded-[8px] border border-[#3b3a44] bg-[#191820]/95 p-3 text-[11px] leading-5 text-[#c9c5d2]">{clickNotice}</div>
          )}
          {editTarget && (
            <form
              data-testid="preview-edit-bar"
              onSubmit={(event) => { event.preventDefault(); void saveEdit(); }}
              className="absolute bottom-3 left-3 right-3 z-20 rounded-[8px] border border-[#3b3a44] bg-[#191820]/95 p-3"
            >
              <div className="mb-2 flex items-center gap-2 text-[10.5px] text-[#8f8b99]">
                <span className="truncate font-mono text-[#c9c5d2]">{editTarget.file}</span>
                <span className="font-mono">{editTarget.nodePath}</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  value={editText}
                  onChange={(event) => setEditText(event.target.value)}
                  placeholder="New text for this element"
                  data-testid="preview-edit-input"
                  className="h-8 min-w-0 flex-1 rounded-[6px] border border-[#3b3a44] bg-[#12111a] px-2 text-[12px] text-[#e8e3f1] outline-none focus:border-[var(--accent)]"
                />
                <button type="submit" disabled={editBusy || !editText.trim()} data-testid="preview-edit-save" className="h-8 rounded-[6px] bg-[var(--accent)] px-3 text-[11.5px] font-semibold text-white disabled:opacity-50">{editBusy ? "Writing..." : "Write to file"}</button>
                <button type="button" onClick={() => { setEditTarget(null); setEditError(""); }} className="h-8 rounded-[6px] border border-[#3b3a44] px-3 text-[11.5px] text-[#a8a4b1]">Cancel</button>
              </div>
              {editError && <div role="alert" data-testid="preview-edit-error" className="mt-2 text-[11px] text-[var(--c-red-11)]">{editError}</div>}
            </form>
          )}
          {error && <div role="alert" className="absolute bottom-3 left-3 right-3 z-20 rounded-[8px] border border-[var(--c-red-3)] bg-[#28191c]/95 p-3 text-[11px] text-[var(--c-red-11)]">{error}</div>}
        </div>
      )}
    </section>
  );
}
