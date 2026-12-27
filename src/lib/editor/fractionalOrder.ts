/**
 * Lexicographical fractional indexing for O(1) drag-and-drop reordering.
 *
 * Moving an item between two neighbors updates only that single node's key
 * instead of re-indexing every sibling in the canvas tree.
 * Keys sort cleanly with standard string comparison (ASCII code point order).
 */

const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const BASE = DIGITS.length;
const FIRST_DIGIT = DIGITS[0];
const ZERO_CHAR = FIRST_DIGIT;

function digitIndex(ch: string): number {
  const idx = DIGITS.indexOf(ch);
  if (idx === -1) {
    throw new Error(`Invalid fractional order key character: "${ch}"`);
  }
  return idx;
}

function validateKey(key: string): void {
  if (key.length === 0) {
    throw new Error("Fractional order key must not be empty");
  }
  for (let i = 0; i < key.length; i++) {
    digitIndex(key[i]);
  }
  if (key[key.length - 1] === ZERO_CHAR && key.length > 1) {
    throw new Error(`Fractional order key must not end with "${ZERO_CHAR}": "${key}"`);
  }
}

function midpoint(a: string, b: string | null): string {
  if (b !== null && a >= b) {
    throw new Error(`Invalid fractional bounds: "${a}" must be < "${b}"`);
  }

  let prefix = "";
  let i = 0;

  while (true) {
    const aChar = i < a.length ? a[i] : ZERO_CHAR;
    const bChar = b !== null && i < b.length ? b[i] : null;
    const aIdx = digitIndex(aChar);
    const bIdx = bChar !== null ? digitIndex(bChar) : BASE;

    if (aIdx === bIdx) {
      prefix += aChar;
      i++;
      continue;
    }

    if (bIdx - aIdx > 1) {
      const midIdx = Math.floor((aIdx + bIdx) / 2);
      return prefix + DIGITS[midIdx];
    }

    // Digits are adjacent (bIdx === aIdx + 1).
    if (b !== null && i + 1 < b.length) {
      return prefix + bChar;
    }

    prefix += aChar;
    i++;
  }
}

/**
 * Generates a sortable string key strictly between `a` and `b`.
 * Pass `null` for an open bound (start or end of a list).
 */
export function generateKeyBetween(a: string | null, b: string | null): string {
  if (a !== null) validateKey(a);
  if (b !== null) validateKey(b);
  if (a !== null && b !== null && a >= b) {
    throw new Error(`Invalid fractional order range: "${a}" >= "${b}"`);
  }

  if (a === null && b === null) {
    return "V";
  }

  if (a === null) {
    // Generate a key strictly less than b.
    return midpoint(ZERO_CHAR, b);
  }

  if (b === null) {
    // Generate a key strictly greater than a.
    const lastIdx = digitIndex(a[a.length - 1]);
    if (lastIdx < BASE - 1) {
      return a.slice(0, -1) + DIGITS[Math.ceil((lastIdx + BASE) / 2)];
    }
    return a + DIGITS[Math.floor(BASE / 2)];
  }

  return midpoint(a, b);
}

/**
 * Generates `n` strictly increasing keys between `a` and `b`.
 */
export function generateNKeysBetween(
  a: string | null,
  b: string | null,
  n: number,
): string[] {
  if (n <= 0) return [];
  if (n === 1) return [generateKeyBetween(a, b)];

  const result: string[] = [];
  if (b === null) {
    let prev = a;
    for (let i = 0; i < n; i++) {
      const next = generateKeyBetween(prev, null);
      result.push(next);
      prev = next;
    }
    return result;
  }

  const mid = Math.floor(n / 2);
  const midKey = generateKeyBetween(a, b);
  const left = generateNKeysBetween(a, midKey, mid);
  const right = generateNKeysBetween(midKey, b, n - mid - 1);
  return [...left, midKey, ...right];
}

/**
 * Assigns initial fractional order keys to an existing ordered array.
 * Safe migration helper for legacy projects without order keys.
 */
export function assignInitialOrderKeys<T extends { id: string }>(
  items: readonly T[],
): Record<string, string> {
  const keys = generateNKeysBetween(null, null, items.length);
  const map: Record<string, string> = {};
  for (let i = 0; i < items.length; i++) {
    map[items[i].id] = keys[i];
  }
  return map;
}

/**
 * Sorts items using their fractional order keys, falling back to `id` for stability.
 */
export function sortByOrderKey<T extends { id: string }>(
  items: readonly T[],
  keys: Readonly<Record<string, string>>,
): T[] {
  return [...items].sort((x, y) => {
    const kx = keys[x.id] ?? "";
    const ky = keys[y.id] ?? "";
    if (kx < ky) return -1;
    if (kx > ky) return 1;
    return x.id.localeCompare(y.id);
  });
}
