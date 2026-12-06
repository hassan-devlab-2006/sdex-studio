/**
 * A CSS length as it is typed into the properties panel.
 *
 * The panel's length control lets a person type the number alone: "100" in Size means 100px, the
 * way every design tool reads it. The style value is a CSS string with its unit attached, so the
 * typed number has to be given the unit before it reaches the document. Writing "100" as the
 * font-size is not a smaller font, it is an invalid declaration the browser throws away, which is
 * what made a 52px heading fall back to the inherited 16px.
 *
 * Only a complete number gets a unit: "1." is a number still being typed, and "auto", "50%" and
 * "1.5rem" already say what they mean.
 */

const NUMBER_ONLY = /^\s*(-?(?:\d+\.?\d*|\.\d+))\s*([a-z%]*)\s*$/i;
const PARTIAL = /^\s*-?(?:\d+\.|\.\d*\.)\s*$/;

export function normalizeLength(raw: string, defaultUnit = "px"): string {
  const text = (raw ?? "").trim();
  if (!text) return "";
  // A trailing dot is a decimal in progress: leave it alone so typing "1.5" is not cut to "15".
  if (PARTIAL.test(text)) return text;
  const match = NUMBER_ONLY.exec(text);
  if (!match) return text;
  const [, number, unit] = match;
  return unit ? `${number}${unit}` : `${number}${defaultUnit}`;
}
