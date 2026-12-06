import type { SwapReport } from "@/lib/ast/swap";

/**
 * The one sentence at the top of the migration report.
 *
 * A cross-project change has two ends, and the sentence has to say which part is where or it says
 * the opposite of what is happening: the block being carried is in the project it comes from, and
 * the project beside it is where that block lands. The panels below the sentence are written per
 * destination ("Into ..."), so a sentence that named a part with its destination read backwards.
 */
export type MigrationSide = { project: string; from?: string; part: string; report: SwapReport };
export type MigrationMode = "swap" | "move" | "copy";

const plural = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

export function migrationSentence(a: MigrationSide, b: MigrationSide | undefined, mode: MigrationMode = "swap"): string {
  const many = /^\d+ blocks$/.test(a.part);
  const origin = a.from && a.from !== a.project ? a.from : null;
  if (mode === "swap" && b) {
    const otherOrigin = b.from && b.from !== b.project ? b.from : null;
    // Each part is named with the project it is in now, then with the project it lands in.
    if (origin && otherOrigin) {
      return `${a.part} moves from ${origin} into ${a.project}, and ${b.part} moves from ${otherOrigin} into ${b.project}.`;
    }
    return `${a.part} in ${origin ?? a.project} changes places with ${b.part} in ${otherOrigin ?? b.project}.`;
  }
  if (mode === "copy") {
    const stays = many ? "The originals stay where they are." : "The original stays where it is.";
    return origin
      ? `${a.part} ${many ? "are copied" : "is copied"} from ${origin} into ${a.project}. ${stays}`
      : `${a.part} ${many ? "are copied" : "is copied"} into ${a.project}. ${stays}`;
  }
  return origin
    ? `${a.part} ${many ? "move" : "moves"} from ${origin} into ${a.project}.`
    : `${a.part} ${many ? "move" : "moves"} into ${a.project}.`;
}

export { plural };
