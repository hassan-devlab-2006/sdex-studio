"use client";

/**
 * Handler objects that never go stale, and never change identity.
 *
 * The canvas is given a bundle of callbacks - select, drag, drop, edit - and every one of them has to
 * see the document as it is at the moment it runs, not as it was when the closure was made. The old
 * shape rebuilt the bundle on every render, which meant every canvas node saw a new object and could
 * not be skipped by memo.
 *
 * This is the ref-mirror pattern. The factory is re-run on every render and its result is kept in a
 * ref, so the closures inside it are always the newest ones. What the canvas receives is a stable
 * object whose every function is a trampoline that looks the newest closure up at call time. Identity
 * is stable, so memo works; the call reads live state, so nothing is stale.
 *
 * The one thing this cannot fix: a component that captured a handler and holds it across renders is
 * holding a trampoline, which is exactly what makes it safe. What it must NOT be used for is a
 * callback that has to keep the state it was created with - there is no such handler in the editor.
 */

import { useRef } from "react";

type Factory<K extends string, T extends object> = (key: K) => T;

export function useLiveFactory<K extends string, T extends object>(build: Factory<K, T>): Factory<K, T> {
  const latest = useRef<Factory<K, T>>(build);
  latest.current = build;
  // One bump per render: the bundle for a key is rebuilt at most once per render, however many of its
  // handlers the tree reads.
  const render = useRef(0);
  render.current += 1;
  const built = useRef(new Map<K, { at: number; value: T }>());
  const trampolines = useRef(new Map<K, Map<string | symbol, (...args: never[]) => unknown>>());
  const stable = useRef<Factory<K, T> | null>(null);

  if (!stable.current) {
    stable.current = (key: K): T => {
      const fresh = (): T => {
        const hit = built.current.get(key);
        if (hit && hit.at === render.current) return hit.value;
        const value = latest.current(key);
        built.current.set(key, { at: render.current, value });
        return value;
      };
      const proxy = new Proxy({} as T, {
        get(_target, prop) {
          const value = (fresh() as Record<string | symbol, unknown>)[prop];
          if (typeof value !== "function") return value;
          let perKey = trampolines.current.get(key);
          if (!perKey) {
            perKey = new Map();
            trampolines.current.set(key, perKey);
          }
          let trampoline = perKey.get(prop);
          if (!trampoline) {
            trampoline = (...args: never[]) => {
              const live = (latest.current(key) as Record<string | symbol, unknown>)[prop];
              return typeof live === "function" ? (live as (...a: never[]) => unknown)(...args) : undefined;
            };
            perKey.set(prop, trampoline);
          }
          return trampoline;
        },
      });
      return proxy;
    };
  }
  return stable.current;
}
