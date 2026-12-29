/**
 * The id has to survive all the way from a file to the thing a person clicked.
 *
 * Two boundaries are in the way. The served copy is what runs, so that copy - not the folder - has to
 * carry the attribute. And the page runs in another origin, so the only way back is a message, which
 * means the proxy in front of the preview has to put a script in the page. That script is duplicated as
 * source text for the proxy process, which has nothing installed, so the last checks here run the copy
 * the proxy really uses and compare it with the one the app builds.
 */

import assert from "node:assert/strict";
import { SDEX_ID_ATTR } from "../src/lib/linked/ids";
import { CLICK_BRIDGE_RUNTIME, clickBridgeScript, injectClickBridge } from "../src/lib/linked/bridgeScript";
import { PROJECT_PREVIEW_PROXY } from "../src/lib/server/projectPreviewProxy";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const ORIGIN = "http://localhost:3000";
const PAGE = "<!doctype html><html><body><main><h1>Hi</h1></main></body></html>";

t("the bridge script watches the id attribute the instrument pass writes", () => {
  const script = clickBridgeScript(ORIGIN);
  assert.match(script, new RegExp(SDEX_ID_ATTR));
  assert.match(script, /closest\(/);
  assert.match(script, /postMessage/);
});

t("the script posts to the editor's origin, not to whatever framed it", () => {
  const script = clickBridgeScript("https://studio.example");
  assert.match(script, /"https:\/\/studio\.example"/);
  assert.doesNotMatch(script, /postMessage\([^)]*,\s*"\*"/, "a wildcard target would let any page collect the clicks");
});

t("only an id crosses the boundary", () => {
  const script = clickBridgeScript(ORIGIN);
  assert.match(script, /\{type:"sdex-node-click",id:id\}/);
  assert.doesNotMatch(script, /innerText|textContent|getBoundingClientRect|clientX|clientY/, "no coordinates and no text: the id is the whole message");
});

t("the script goes at the end of the document, inside the body", () => {
  const injected = injectClickBridge(PAGE, ORIGIN);
  const at = injected.indexOf("<script>");
  assert.ok(at > injected.indexOf("<h1>Hi</h1>"), "the page renders before the watcher starts");
  assert.ok(at < injected.indexOf("</body>"));
});

t("a page with no body tag still gets the script", () => {
  const fragment = "<div>just a fragment</div>";
  assert.ok(injectClickBridge(fragment, ORIGIN).endsWith("</script>"));
  const htmlOnly = "<html><head></head></html>";
  const injected = injectClickBridge(htmlOnly, ORIGIN);
  assert.ok(injected.indexOf("<script>") < injected.indexOf("</html>"));
});

t("the proxy's own copy behaves exactly like the app's", () => {
  // Run the text the proxy process is started with, the way the proxy would.
  const factory = new Function(`${CLICK_BRIDGE_RUNTIME}\nreturn { sdexClickBridge, sdexInjectHtml };`) as () => {
    sdexClickBridge: (origin: string) => string;
    sdexInjectHtml: (html: string, origin: string) => string;
  };
  const runtime = factory();
  for (const origin of [ORIGIN, "https://studio.example", "http://127.0.0.1:4317"]) {
    assert.equal(runtime.sdexClickBridge(origin), clickBridgeScript(origin));
    assert.equal(runtime.sdexInjectHtml(PAGE, origin), injectClickBridge(PAGE, origin));
    assert.equal(runtime.sdexInjectHtml("<div>x</div>", origin), injectClickBridge("<div>x</div>", origin));
  }
});

t("the proxy source is valid JavaScript once the bridge is in it", () => {
  // The proxy runs as `node -e <source>` in a bare process: a syntax error there is a preview that
  // never starts, and nothing in a type check would catch it.
  assert.match(PROJECT_PREVIEW_PROXY, /function sdexInjectHtml/);
  assert.doesNotMatch(PROJECT_PREVIEW_PROXY, /__SDEX_BRIDGE__/);
  assert.doesNotThrow(() => new Function(PROJECT_PREVIEW_PROXY));
});

t("the proxy only touches html it was asked to bridge", () => {
  const runtime = new Function(`${CLICK_BRIDGE_RUNTIME}\nreturn sdexInjectHtml;`)() as (html: string, origin: string) => string;
  // With no bridge origin the proxy passes the response through; the injection itself is what this
  // checks, so an empty origin must not produce a wildcard listener.
  assert.doesNotMatch(runtime(PAGE, ""), /postMessage\([^)]*,\s*"\*"/);
});

console.log(`\n${passed} checks passed`);
