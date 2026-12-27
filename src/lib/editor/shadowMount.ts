/**
 * Safe Shadow DOM mount helper for remixed cross-project sections.
 *
 * Isolates section styles inside a ShadowRoot using constructable stylesheets
 * (`adoptedStyleSheets`) when available, falling back cleanly to a scoped `<style>`
 * element inside the shadow tree.
 */

import { isolateImportedStylesheet } from "./styleIsolation";

export interface ShadowSectionMount {
  readonly shadowRoot: ShadowRoot;
  readonly container: HTMLDivElement;
  readonly updateStyles: (rawCss: string) => void;
  readonly unmount: () => void;
}

function supportsAdoptedStyleSheets(root: ShadowRoot): boolean {
  return (
    typeof CSSStyleSheet !== "undefined" &&
    "replaceSync" in CSSStyleSheet.prototype &&
    "adoptedStyleSheets" in root
  );
}

/**
 * Attaches an open ShadowRoot to `host` with isolated `@layer` + RTL-logical styles.
 */
export function mountIsolatedShadowSection(
  host: HTMLElement,
  sourceProjectId: string,
  initialCss = "",
): ShadowSectionMount {
  const shadowRoot = host.shadowRoot ?? host.attachShadow({ mode: "open" });

  // Clear previous mount content cleanly.
  while (shadowRoot.firstChild) {
    shadowRoot.removeChild(shadowRoot.firstChild);
  }

  let sheet: CSSStyleSheet | null = null;
  let fallbackStyle: HTMLStyleElement | null = null;

  const updateStyles = (rawCss: string) => {
    const isolatedCss = isolateImportedStylesheet(rawCss, sourceProjectId);
    if (supportsAdoptedStyleSheets(shadowRoot)) {
      if (!sheet) {
        sheet = new CSSStyleSheet();
        shadowRoot.adoptedStyleSheets = [sheet];
      }
      sheet.replaceSync(isolatedCss);
      return;
    }

    if (!fallbackStyle) {
      fallbackStyle = document.createElement("style");
      shadowRoot.prepend(fallbackStyle);
    }
    fallbackStyle.textContent = isolatedCss;
  };

  const container = document.createElement("div");
  container.dataset.sdexIsolated = sourceProjectId;
  shadowRoot.appendChild(container);

  if (initialCss.trim().length > 0) {
    updateStyles(initialCss);
  }

  const unmount = () => {
    if (supportsAdoptedStyleSheets(shadowRoot)) {
      shadowRoot.adoptedStyleSheets = [];
    }
    while (shadowRoot.firstChild) {
      shadowRoot.removeChild(shadowRoot.firstChild);
    }
  };

  return {
    shadowRoot,
    container,
    updateStyles,
    unmount,
  };
}
