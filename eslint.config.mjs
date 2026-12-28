// ESLint, flat config, for the code Next.js does not lint for us.
//
// `npm run lint` stays `tsc --noEmit`: types are the gate that has caught real bugs in this repo, and
// it must keep working on a machine where only the production dependencies are installed. This is the
// second gate, and it is `npm run lint:eslint` so a missing dev dependency can never break `lint`.
import next from "eslint-config-next";

export default [
  ...next,
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "release/**",
      "public/**",
      // One-off investigations, kept for the record: they are probes, not product code.
      "scripts/probes/**",
      "vendor/**",
    ],
  },
  {
    rules: {
      // A run is a loop with retries and streams: a floating promise there is a lost error.
      "@typescript-eslint/no-floating-promises": "off",
      "no-console": "off",
    },
  },
];
