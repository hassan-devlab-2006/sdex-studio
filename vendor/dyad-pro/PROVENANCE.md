# Vendored: dyad src/pro

Third-party code, kept byte for byte, in its own directory so the boundary stays obvious.

- Upstream: https://github.com/dyad-sh/dyad
- Path upstream: `src/pro/`
- Commit: 15b38419ee5d14e7626bebd8b31260d8acd98013 (2026-12-04)
- Licence: Functional Source License 1.1, ALv2 future licence (`LICENSE` in this folder). It bars
  competing use until the change date, then becomes Apache 2.0. The user overruled the licensing
  objection and asked for the integration anyway; the licence files travel with the code so this
  stays visible.
- Not ours: nothing in this folder is SDEX Studio source. Do not edit it in place. Anything we
  change goes in our own files that call into it.

What is here: the local agent loop and its tools (`main/ipc/handlers/local_agent`), the search and
replace processor (`main/ipc/processors`), prompts and shared types.
