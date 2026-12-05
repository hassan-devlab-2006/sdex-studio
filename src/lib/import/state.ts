/**
 * Bringing a project in from outside: a folder on the machine, or a repository URL.
 *
 * The phases, the failure classes and the recovery each failure is allowed to offer are taken from
 * onlook's github-import design (apps/studio/src/main/github-import, Apache-2.0). Copied structure,
 * rewritten against our own types. Their licence and NOTICE ship with the app.
 *
 * The rule the whole flow rests on: an interrupted import never leaves a half-copied project
 * behind. A clone that is superseded or abandoned is journalled first and deleted only by the next
 * startup that owns it.
 */

export type ImportSource =
  | { kind: "folder"; path: string }
  | { kind: "repo"; url: string; branch?: string };

export type ImportPhase = "idle" | "loading" | "ready" | "cloning" | "done" | "failed";

/** What a failure means for the person, and the only recovery the flow may offer for it. */
export type ImportFailure = "auth" | "not-shared" | "network" | "not-a-project" | "cancelled" | "unknown";

export type ImportState =
  | { phase: "idle" }
  | { phase: "loading"; source: ImportSource }
  | { phase: "ready"; source: ImportSource; name: string; fileCount: number; framework: string | null }
  | { phase: "cloning"; source: ImportSource; percent: number }
  | { phase: "done"; projectId: string; name: string }
  | { phase: "failed"; source: ImportSource; failure: ImportFailure; message: string; retryable: boolean };

export const IMPORT_FAILURES: Record<ImportFailure, { retryable: boolean; line: string }> = {
  auth: { retryable: true, line: "The repository refused the connection. Reconnect the account and try again." },
  "not-shared": { retryable: false, line: "That repository is not shared with this account." },
  network: { retryable: true, line: "The network dropped before the import finished. Try again." },
  "not-a-project": { retryable: false, line: "That folder does not look like a project: no package.json or index file at its root." },
  cancelled: { retryable: true, line: "The import was cancelled. Nothing was kept." },
  unknown: { retryable: true, line: "The import did not finish." },
};

/**
 * A clone failure from git's own exit output. 401 means the credential is wrong or expired, 403
 * means the repo exists but is not shared with this account, anything else is the network.
 */
export function classifyCloneFailure(output: string): ImportFailure {
  const text = output.toLowerCase();
  if (/401|authentication failed|could not read username|permission denied \(publickey\)/.test(text)) return "auth";
  if (/403|not found|repository not found/.test(text)) return "not-shared";
  if (/could not resolve host|timed out|network is unreachable|early eof|connection reset/.test(text)) return "network";
  return "unknown";
}

/** A folder is only a project if something at its root says so. */
export function looksLikeProject(files: readonly string[]): boolean {
  const root = files.filter((f) => !f.includes("/"));
  return root.some((f) => /^(package\.json|index\.html|vite\.config\.(t|j)s|next\.config\.(t|j)s|astro\.config\.mts)$/.test(f));
}

/**
 * Which package manager a lockfile implies. Twenty lines, the same map onlook uses, so an imported
 * project is installed with the manager it was written with instead of ours.
 */
export function packageManagerFor(files: readonly string[]): "npm" | "pnpm" | "yarn" | "bun" | null {
  const has = (name: string) => files.includes(name);
  if (has("bun.lockb") || has("bun.lock")) return "bun";
  if (has("pnpm-lock.yaml")) return "pnpm";
  if (has("yarn.lock")) return "yarn";
  if (has("package-lock.json")) return "npm";
  return null;
}

/** Which states a next event is allowed to reach. Anything else is a bug, not a surprise. */
const NEXT: Record<ImportPhase, ImportPhase[]> = {
  idle: ["loading", "failed"],
  loading: ["ready", "failed", "cloning"],
  ready: ["cloning", "done", "failed", "idle"],
  cloning: ["done", "failed", "ready"],
  done: ["idle", "loading"],
  failed: ["idle", "loading"],
};

export function canMove(from: ImportPhase, to: ImportPhase): boolean {
  return NEXT[from].includes(to);
}

/** Fold one event into the state, refusing a move the flow does not allow. */
export function reduce(state: ImportState, next: ImportState): ImportState {
  if (!canMove(state.phase, next.phase)) {
    return {
      phase: "failed",
      source: "source" in next ? next.source : { kind: "folder", path: "" },
      failure: "unknown",
      message: `the import tried to go from ${state.phase} to ${next.phase}`,
      retryable: true,
    };
  }
  return next;
}

/** The journal entry written before a clone starts, so a half-copy can be found and removed later. */
export type ImportJournalEntry = {
  id: string;
  startedAt: string;
  source: ImportSource;
  /** The folder the clone writes into. Only the owner may delete it. */
  target: string;
  owner: string;
  phase: ImportPhase;
};

/** Entries the current process owns and never finished: those folders are safe to remove. */
export function abandonedClones(entries: readonly ImportJournalEntry[], owner: string): ImportJournalEntry[] {
  return entries.filter((e) => e.owner === owner && e.phase !== "done" && e.phase !== "idle");
}
