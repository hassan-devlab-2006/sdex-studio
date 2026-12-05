# Deploy notes

## Biome baseline (errors-only gate, biome.json)
Rules turned off, re-enable later if wanted:
- suspicious/noArrayIndexKey
- suspicious/useIterableCallbackReturn
- correctness/useExhaustiveDependencies
- security/noDangerouslySetInnerHtml (static first-party SVG/icon data only)
- all a11y rules (canvas editor custom click targets)
- *.gen.ts files excluded

## First Microsoft Store package (2026-12-06)

The first `.msix` this repo ever produced was built on CI run **47581670570** (branch
`ci/win-publisher`, head `78313b8`, Windows runner, electron-builder `27.0.0-alpha.16`). It was not
uploaded: the job failed in the step after it, when NSIS packaging died. The package itself built.

Log lines from that run, verbatim:

```
• building        target=MSIX arch=x64 file=release\SDEX Studio 0.1.0.msix
• AppX/MSIX package is not signed  reason=Windows Store only build
• signing skipped  path=release\SDEX Studio 0.1.0.msix reason=no code signing certificate configured
```

Unsigned is expected for a Store-only build: the Store signs the package when it is submitted. The
same run had to opt out of update signature verification (`win.verifyUpdateCodeSignature: false`)
because electron-builder 27 refuses to write `app-update.yml` without a publisher name and there is
no code signing certificate yet. Revisit that the day the build is signed.

### NSIS is blocked upstream, do not re-debug it here

`makensis.cmd` fails with `Error: unterminated string parsing line at <command line>:34`. This is
electron-builder issue 10689: the bundled Windows NSIS batch wrapper loses the quoted `-X` directives
when it is spawned through `cross-spawn` 7.1.2 (a security-patched release), so the compiler sees an
unterminated string. https://github.com/electron-userland/electron-builder/issues/10689

Until that is fixed upstream the workflow builds the `msix` target only. The Store package does not
go through the wrapper, so it is unaffected.
