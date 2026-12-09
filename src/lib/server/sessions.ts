import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { del, get, put, storageOn } from "@/lib/server/storage";
import type { ForgeNode } from "@/lib/ast/types";
import type { CodeFileIssue } from "@/lib/codegen/code-files";
import { dataRoot } from "./dataDir";

/**
 * Editor sessions: the person's own work, stored on the server without a sign-in.
 *
 * A session is keyed by an anonymous id the browser keeps. The first save creates the record;
 * every later save writes the projects, and every version the person takes is appended to the
 * same record. The browser keeps only a cache, so a reload on the same browser and the same
 * record agree.
 *
 * Claiming: a session can later be adopted by an API key (`claimedBy`) without moving any data.
 * The record stays where it is; only the owner changes. That is why nothing here is keyed by the
 * browser beyond the id itself.
 */

export type SessionVersion = { id: string; projectId: string; name: string; at: number; ast: ForgeNode };
export type SessionUi = { activeProjectId: string; openIds: string[]; home: boolean };
export type SessionProject = { id: string; name: string; ast: ForgeNode; codeFiles?: Record<string, string>; codeFileIssues?: Record<string, CodeFileIssue> };
export type Session = {
  id: string;
  projects: SessionProject[];
  ui: SessionUi | null;
  rev: number;
  createdAt: string;
  updatedAt: string;
  /** Newest first, capped per project so one busy project cannot grow the record without bound. */
  versions: SessionVersion[];
  /**
   * The project that adopted this session, by id. A key that authorizes that project can then read
   * and write the record. The record itself does not move: only its owner changes.
   */
  claimedBy?: string;
};

const DIR = path.join(dataRoot(), "sessions");
const CLAIM_DIR = path.join(dataRoot(), "claims");
const BLOB_ON = storageOn;
const MAX_VERSIONS_PER_PROJECT = 20;
const MAX_BYTES = 24_000_000;

/** The shape the browser is allowed to send, and the shape we are willing to store. */
export function validSessionId(id: unknown): id is string {
  return typeof id === "string" && /^c_[A-Za-z0-9_-]{8,40}$/.test(id);
}

function fileFor(id: string) {
  return path.join(DIR, `${id}.json`);
}

function readLocal(id: string): Session | null {
  try {
    return JSON.parse(fs.readFileSync(fileFor(id), "utf8")) as Session;
  } catch {
    return null;
  }
}

function writeLocal(id: string, session: Session) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(fileFor(id), JSON.stringify(session));
  } catch {
    /* the blob is the durable copy; a read-only filesystem is not a failure */
  }
}

export async function readSession(id: string): Promise<Session | null> {
  if (BLOB_ON) {
    try {
      const r = await get(`sessions/${id}.json`, { access: "private", useCache: false });
      if (r && r.statusCode === 200) {
        const session = JSON.parse(await new Response(r.stream).text()) as Session;
        writeLocal(id, session);
        return session;
      }
      return null;
    } catch {
      /* fall through to the local copy */
    }
  }
  return readLocal(id);
}

export async function writeSession(session: Session): Promise<{ ok: boolean; error?: string }> {
  const body = JSON.stringify(session);
  if (body.length > MAX_BYTES) return { ok: false, error: "this session is too large to store" };
  if (BLOB_ON) {
    try {
      await put(`sessions/${session.id}.json`, body, { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
      writeLocal(session.id, session);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "the store refused the write" };
    }
  }
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(fileFor(session.id), body);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the store refused the write" };
  }
}

/** Remove one validated session id; used to clean up isolated end-to-end test sessions. */
export async function deleteSession(id: string): Promise<void> {
  if (!validSessionId(id)) return;
  if (BLOB_ON) {
    try { await del(`sessions/${id}.json`); } catch { /* also remove the local mirror below */ }
  }
  try { fs.unlinkSync(fileFor(id)); } catch { /* the local mirror may not exist */ }
}

/** Add a version, keeping the newest MAX_VERSIONS_PER_PROJECT for that project. */
export function withVersion(session: Session, version: SessionVersion): Session {
  const sameProject = [version, ...session.versions.filter((v) => v.projectId === version.projectId)].slice(0, MAX_VERSIONS_PER_PROJECT);
  const others = session.versions.filter((v) => v.projectId !== version.projectId);
  return { ...session, versions: [...sameProject, ...others].sort((a, b) => b.at - a.at) };
}

export function newVersionId() {
  return `v_${crypto.randomBytes(8).toString("hex")}`;
}


/** claims/<projectId>.json says which session that project owns. One project owns at most one session. */
export async function readClaim(projectId: string): Promise<string | null> {
  const pathname = `claims/${projectId}.json`;
  if (BLOB_ON) {
    try {
      const r = await get(pathname, { access: "private", useCache: false });
      if (r && r.statusCode === 200) {
        const body = JSON.parse(await new Response(r.stream).text()) as { session?: string };
        return body.session ?? null;
      }
      return null;
    } catch { /* fall through to the local copy */ }
  }
  try {
    const body = JSON.parse(fs.readFileSync(path.join(CLAIM_DIR, `${projectId}.json`), "utf8")) as { session?: string };
    return body.session ?? null;
  } catch {
    return null;
  }
}

export async function writeClaim(projectId: string, sessionId: string): Promise<{ ok: boolean; error?: string }> {
  const body = JSON.stringify({ session: sessionId, at: new Date().toISOString() });
  if (BLOB_ON) {
    try {
      await put(`claims/${projectId}.json`, body, { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "the store refused the claim" };
    }
  }
  try {
    fs.mkdirSync(CLAIM_DIR, { recursive: true });
    fs.writeFileSync(path.join(CLAIM_DIR, `${projectId}.json`), body);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the store refused the claim" };
  }
}
