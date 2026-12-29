/**
 * Why a folder cannot be opened, in words that tell the person what to do next.
 *
 * A folder can fail to become a canvas for one reason: the page it starts from has nothing to draw.
 * Everything in it is a value it is handed - a prop, a piece of state, a list from a database - and the
 * canvas draws what is written down, not what will be computed later. That is a boundary of the feature,
 * so the sentence has to say three things and stop: which file was opened, why there is nothing to draw
 * in it, and what to do instead.
 *
 * It used to say "The entry file did not contain static page content that can be turned into editor
 * blocks", which is three pieces of jargon and a file name nobody recognises. The file it actually
 * tried is the one thing the person can act on, so it is named, and the rest is ordinary language.
 */

export function noDrawablePageMessage(filePath: string): string {
  const file = filePath?.trim() || "the file this folder starts from";
  return `This folder has no page the canvas can draw. I opened ${file} and everything in it comes from data it is given (props), so there is nothing to turn into blocks. Open a folder with a page that has real content in it, or start from a template.`;
}
