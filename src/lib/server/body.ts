/**
 * Bounded request-body reading for the public endpoints.
 *
 * A route that calls req.json() or req.formData() directly buffers whatever the caller
 * sends, so one request with a huge body costs the function its memory and its time. These
 * helpers read the stream with a byte ceiling, stop as soon as it is passed, and give the
 * caller a plain "too large" answer instead.
 */

export const MAX_JSON_BODY = 2_000_000;

/** The body as text, or null when it is over `max` bytes (declared or actual). */
export async function readBodyLimited(req: Request, max: number = MAX_JSON_BODY): Promise<string | null> {
  const declared = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > max) {
        try { await reader.cancel(); } catch { /* already closed */ }
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const all = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.byteLength; }
  return new TextDecoder().decode(all);
}

/** JSON body within the ceiling, or null when it is missing, too large or not JSON. */
export async function readJsonLimited<T>(req: Request, max: number = MAX_JSON_BODY): Promise<T | null> {
  const text = await readBodyLimited(req, max);
  if (text === null || !text) return null;
  try { return JSON.parse(text) as T; } catch { return null; }
}

/** application/x-www-form-urlencoded body as a flat map, within the ceiling, or null. */
export async function readFormLimited(req: Request, max: number = MAX_JSON_BODY): Promise<Record<string, string> | null> {
  const text = await readBodyLimited(req, max);
  if (text === null) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(text).entries()) out[k] = v;
  return out;
}
