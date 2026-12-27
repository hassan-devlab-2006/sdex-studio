/**
 * The agent's eyes.
 *
 * The tree tells the agent what the page is made of. It cannot tell it that two cards overlap, that a
 * heading is clipped, or that the contrast on a button makes it unreadable. Those are pixels, and on
 * the desktop build the shell can hand them over.
 *
 * It is behind a switch and off by default: an image in every turn is a real cost in tokens and in
 * latency, and most edits do not need one. The person decides whether their agent looks.
 */

const KEY = "sdex.agent.vision";

type DesktopBridge = {
  capture?: (options?: { maxWidth?: number }) => Promise<{ ok: boolean; dataUrl?: string; width?: number; height?: number; error?: string }>;
};

export function visionOn(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setVision(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode: the switch is remembered for this turn only */
  }
  window.dispatchEvent(new CustomEvent("forge:vision", { detail: { on } }));
}

/** Whether this build can take a picture at all: only the desktop shell can. */
export function canSee(): boolean {
  if (typeof window === "undefined") return false;
  const bridge = (window as Window & { forgeDesktop?: DesktopBridge }).forgeDesktop;
  return typeof bridge?.capture === "function";
}

/**
 * One JPEG of the window, as a data URL, or null when this build cannot take one.
 *
 * The width is capped: a full-resolution capture of a 4K window is megabytes of base64 that costs
 * the person tokens on every turn, and the model does not need more than about a thousand pixels to
 * see a layout. A failure is not an error the person has to deal with: the turn simply goes without
 * the picture.
 */
export async function captureWindow(maxWidth = 1024): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const bridge = (window as Window & { forgeDesktop?: DesktopBridge }).forgeDesktop;
  if (typeof bridge?.capture !== "function") return null;
  try {
    const shot = await bridge.capture({ maxWidth });
    return shot.ok && shot.dataUrl ? shot.dataUrl : null;
  } catch {
    return null;
  }
}
