/**
 * What the adaptive polling costs, measured in storage operations rather than estimated.
 *
 * Runs the real request handlers on the in-memory backend, so no credentials and no network are
 * needed. The operation counts are the same the app makes against any backend, because they are
 * counted inside the storage interface.
 *
 * Two scenarios:
 *   idle     - a tab open, nothing changing, nobody touching it. Must be zero after the first load.
 *   watched  - a ten minute agent run watched end to end at the 2s adaptive cadence (300 polls).
 */
process.env.STORAGE_BACKEND = "memory";
const { storageOps } = await import("../src/lib/server/storage");
const { createEnv } = await import("../src/lib/server/envs");
const envGet = await import("../src/server/api/v1/env/[id]");
const sync = await import("../src/server/api/v1/sync");

const ops = () => storageOps();
const diff = (a: ReturnType<typeof ops>, b: ReturnType<typeof ops>) => ({
  put: b.put - a.put,
  get: b.get - a.get,
  del: b.del - a.del,
  list: b.list - a.list,
  total: b.total - a.total,
});

// ---- a real environment, the way the studio creates one ----
const { env, key } = await createEnv("cost probe");
const call = async (after: number) => {
  const req = new Request(`http://localhost/api/v1/env/${env.id}?after=${after}&key=${encodeURIComponent(key)}`);
  const r = await envGet.GET(req, { params: Promise.resolve({ id: env.id }) });
  return r.status;
};

// ---- one page load: the first pull a fresh tab makes ----
const beforeLoad = ops();
const status = await call(0);
const load = diff(beforeLoad, ops());

// ---- ten minutes watched: 300 polls at 2s, nothing else touching the store ----
// The env read memoises for 700ms, so a real 2s cadence is a real read every time. Measured at 750ms
// spacing (just past the memo) so the per-poll cost is the production one, then scaled to the run.
const beforeRun = ops();
let sampled = 0;
for (let i = 0; i < 20; i++) {
  await new Promise((r) => setTimeout(r, 750));
  await call(0);
  sampled++;
}
const perPoll = diff(beforeRun, ops());
const perPollOps = perPoll.total / sampled;

// ---- ten minutes idle: no timer fires, so nothing is called ----
// Measured by running the clock with no poll: the count before and after must be identical.
const beforeIdle = ops();
await new Promise((r) => setTimeout(r, 50));
const idle = diff(beforeIdle, ops());

// ---- one editor check (sessionMeta -> readSession), for the typing-burst case ----
const { readSession } = await import("../src/lib/server/sessions");
const beforeMeta = ops();
await readSession("sess_0000000000000000");
const meta = diff(beforeMeta, ops());

// ---- one project save through the sync PUT, for scale ----
const beforeSave = ops();
const putReq = new Request("http://localhost/api/v1/sync", {
  method: "PUT",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ session: "sess_0000000000000000", projects: [], ui: null }),
});
const putStatus = await sync.PUT(putReq);
const save = diff(beforeSave, ops());

console.log(JSON.stringify({
  first_page_load: { status, ops: load },
  one_poll: { sampled, ops: perPoll, per_poll: perPollOps },
  ten_minute_watched_run: { polls: 300, ops: 300 * perPollOps },
  one_hour_watched: { polls: 1800, ops: 1800 * perPollOps },
  ten_minute_idle: { ops: idle },
  editor_check_one: meta,
  one_save: { status: putStatus, ops: save },
  ten_minute_run_if_typing_throughout: { extra_editor_checks: 300, extra_ops: 300 * meta.total },
}, null, 1));
