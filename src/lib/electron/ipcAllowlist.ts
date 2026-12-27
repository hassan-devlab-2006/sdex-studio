/**
 * Strict IPC channel allowlist and payload validators for Electron.
 *
 * Aligns with Electron security best practices:
 * - Never expose generic `ipcRenderer.send/invoke` pass-throughs from preload.
 * - Bind one explicit method per allowed channel.
 * - Validate every argument inside the main process before executing.
 */

export const ALLOWED_IPC_CHANNELS = [
  "canvas:capturePage",
  "canvas:readAriaSnapshot",
  "agent:cancelRun",
  "project:exportZip",
] as const;

export type AllowedIpcChannel = (typeof ALLOWED_IPC_CHANNELS)[number];

const ALLOWED_SET = new Set<string>(ALLOWED_IPC_CHANNELS);

export interface CapturePagePayload {
  readonly projectId: string;
  readonly reason: string;
}

export interface ReadAriaPayload {
  readonly projectId: string;
  readonly scopeSelector?: string;
}

export interface CancelRunPayload {
  readonly runId: string;
}

export interface ExportZipPayload {
  readonly projectId: string;
  readonly includeAssets: boolean;
}

export function isAllowedIpcChannel(channel: string): channel is AllowedIpcChannel {
  return ALLOWED_SET.has(channel);
}

function isNonEmptyString(value: unknown, maxLen = 200): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLen;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateCapturePagePayload(value: unknown): value is CapturePagePayload {
  return (
    isPlainObject(value) &&
    isNonEmptyString(value.projectId, 128) &&
    isNonEmptyString(value.reason, 240)
  );
}

export function validateReadAriaPayload(value: unknown): value is ReadAriaPayload {
  if (!isPlainObject(value) || !isNonEmptyString(value.projectId, 128)) {
    return false;
  }
  if (value.scopeSelector !== undefined && !isNonEmptyString(value.scopeSelector, 200)) {
    return false;
  }
  return true;
}

export function validateCancelRunPayload(value: unknown): value is CancelRunPayload {
  return isPlainObject(value) && isNonEmptyString(value.runId, 128);
}

export function validateExportZipPayload(value: unknown): value is ExportZipPayload {
  return (
    isPlainObject(value) &&
    isNonEmptyString(value.projectId, 128) &&
    typeof value.includeAssets === "boolean"
  );
}
