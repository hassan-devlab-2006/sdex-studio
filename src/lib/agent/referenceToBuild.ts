/**
 * Reference-to-Build context serializer.
 *
 * Lets a user pin shapes, sections, or structure snippets from one or more open
 * projects and hand a clean, bounded reference pack to either the in-app agent
 * or an external MCP agent so it can build matching components directly on top.
 */

export interface ReferenceSelectionSlot {
  readonly slotId: string;
  readonly sourceProjectId: string;
  readonly sourceProjectName: string;
  readonly nodeId: string;
  readonly label: string;
  readonly kind: "section" | "component" | "shape" | "layout" | "token-group";
  /** Optional concise ARIA excerpt for structural grounding. */
  readonly ariaSnippet?: string;
  /** Optional design tokens extracted from this selection (colors, radii, fonts, spacing). */
  readonly tokens?: Readonly<Record<string, string>>;
  /** Optional user note explaining what to borrow or match. */
  readonly note?: string;
}

export interface ReferenceBuildPack {
  readonly createdAt: number;
  readonly goal: string;
  readonly slotCount: number;
  readonly truncated: boolean;
  readonly slots: readonly ReferenceSelectionSlot[];
  readonly promptBlock: string;
}

export interface BuildReferenceOptions {
  maxSlots?: number;
  maxSnippetChars?: number;
  maxTokensPerSlot?: number;
}

function clampText(text: string | undefined, maxChars: number): string | undefined {
  if (!text) return undefined;
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxChars ? `${trimmed.slice(0, maxChars - 1)}…` : trimmed;
}

/**
 * Builds a deterministic, token-bounded reference pack from pinned user selections.
 */
export function buildReferencePack(
  goal: string,
  slots: readonly ReferenceSelectionSlot[],
  options: BuildReferenceOptions = {},
): ReferenceBuildPack {
  const maxSlots = Math.max(1, options.maxSlots ?? 8);
  const maxSnippetChars = Math.max(80, options.maxSnippetChars ?? 600);
  const maxTokensPerSlot = Math.max(1, options.maxTokensPerSlot ?? 16);

  const truncated = slots.length > maxSlots;
  const kept: ReferenceSelectionSlot[] = slots.slice(0, maxSlots).map((slot) => {
    const tokenEntries = slot.tokens
      ? Object.entries(slot.tokens).slice(0, maxTokensPerSlot)
      : [];
    const tokens =
      tokenEntries.length > 0 ? Object.fromEntries(tokenEntries) : undefined;

    return {
      ...slot,
      ariaSnippet: clampText(slot.ariaSnippet, maxSnippetChars),
      note: clampText(slot.note, 240),
      tokens,
    };
  });

  const lines: string[] = [
    `Reference-to-Build Goal: ${goal.trim() || "Match the selected references"}`,
    `Selected References (${kept.length}${truncated ? ` of ${slots.length}, truncated` : ""}):`,
  ];

  for (const slot of kept) {
    lines.push(
      `- [${slot.kind}] ${slot.label} (project: ${slot.sourceProjectName}, nodeId: ${slot.nodeId})`,
    );
    if (slot.note) {
      lines.push(`  Note: ${slot.note}`);
    }
    if (slot.tokens) {
      const pairs = Object.entries(slot.tokens)
        .map(([k, v]) => `${k}=${v}`)
        .join(", ");
      lines.push(`  Tokens: ${pairs}`);
    }
    if (slot.ariaSnippet) {
      lines.push("  Structure:");
      for (const row of slot.ariaSnippet.split("\n")) {
        lines.push(`    ${row}`);
      }
    }
  }

  return {
    createdAt: Date.now(),
    goal: goal.trim(),
    slotCount: kept.length,
    truncated,
    slots: kept,
    promptBlock: lines.join("\n"),
  };
}
