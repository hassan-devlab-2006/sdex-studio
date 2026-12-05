# Deploy notes

## Biome baseline (errors-only gate, biome.json)
Rules turned off, re-enable later if wanted:
- suspicious/noArrayIndexKey
- suspicious/useIterableCallbackReturn
- correctness/useExhaustiveDependencies
- security/noDangerouslySetInnerHtml (static first-party SVG/icon data only)
- all a11y rules (canvas editor custom click targets)
- *.gen.ts files excluded
