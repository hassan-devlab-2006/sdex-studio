/**
 * The little script that carries a click back out of the running page.
 *
 * The preview is a real dev server in another origin, so the studio cannot read its DOM. What it can
 * do is receive a message, and that is all this script sends: the id of the element that was clicked,
 * read from the attribute the instrument pass put there. No coordinates, no DOM path, no text, and no
 * element at all when nothing with an id was hit - the studio decides what that means, not the page.
 *
 * The message goes only to the editor's own origin, so a page that has been opened somewhere else
 * cannot collect clicks by embedding it.
 *
 * The proxy that fronts the preview runs in a separate process with nothing installed, so it carries
 * its own copy of this logic as source text. ./bridge-parity in the test suite keeps the two identical.
 */

import { SDEX_ID_ATTR } from "./ids";

/** The script tag the preview page receives, already scoped to one editor origin. */
export function clickBridgeScript(targetOrigin: string): string {
  const origin = JSON.stringify(targetOrigin);
  return `<script>(function(){var o=${origin};document.addEventListener("click",function(e){var n=e.target;var el=n&&n.closest?n.closest("[${SDEX_ID_ATTR}]"):null;var id=el?el.getAttribute("${SDEX_ID_ATTR}"):null;try{window.parent.postMessage({type:"sdex-node-click",id:id},o)}catch(_){}} ,true);})();</script>`;
}

/** Put the script at the end of the document, so it never blocks the page it is watching. */
export function injectClickBridge(html: string, targetOrigin: string): string {
  const script = clickBridgeScript(targetOrigin);
  const body = html.lastIndexOf("</body>");
  if (body !== -1) return `${html.slice(0, body)}${script}${html.slice(body)}`;
  const root = html.lastIndexOf("</html>");
  if (root !== -1) return `${html.slice(0, root)}${script}${html.slice(root)}`;
  return `${html}${script}`;
}

/**
 * The same two functions, as source for the proxy process.
 *
 * It runs from a `node -e` string in the preview's temporary folder, where none of the app's modules
 * exist, so the logic has to travel as text. A test runs this text and compares its output with the
 * functions above, so the two cannot drift apart quietly.
 */
export const CLICK_BRIDGE_RUNTIME = String.raw`
function sdexClickBridge(origin) {
  var o = JSON.stringify(origin);
  return '<script>(function(){var o=' + o + ';document.addEventListener("click",function(e){var n=e.target;var el=n&&n.closest?n.closest("[data-sdex-id]"):null;var id=el?el.getAttribute("data-sdex-id"):null;try{window.parent.postMessage({type:"sdex-node-click",id:id},o)}catch(_){}} ,true);})();</script>';
}
function sdexInjectHtml(html, origin) {
  var script = sdexClickBridge(origin);
  var body = html.lastIndexOf('</body>');
  if (body !== -1) return html.slice(0, body) + script + html.slice(body);
  var root = html.lastIndexOf('</html>');
  if (root !== -1) return html.slice(0, root) + script + html.slice(root);
  return html + script;
}
`;
