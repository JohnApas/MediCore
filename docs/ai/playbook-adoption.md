# Playbook adoption (digits → MEDICORE)

**Last updated:** 2026-11-28  
**Status:** Active tracker

Source playbook: [`PLAYBOOK-documentation-fe-be-and-agents.md`](../../PLAYBOOK-documentation-fe-be-and-agents.md)

## Path mapping

| digits habit | MEDICORE path |
| --- | --- |
| `digitsv2/docs/usage/README.md` | [`docs/usage/README.md`](../usage/README.md) |
| `digitsv2-be/docs/README.md` | [`docs/README.md`](../README.md) |
| FE `AGENTS.md` | [`AGENTS.md`](../../AGENTS.md) |
| BE `AGENTS.md` | [`api/AGENTS.md`](../../api/AGENTS.md) |
| Module technical docs | `docs/modules/<m>/module.md` (migration from split files per plan §13.10) |
| API contracts | [`docs/api/README.md`](../api/README.md) + module sections |
| Design specs | [`docs/design/`](../design/) |

## Adoption checklist

| Phase | Item | Status |
| --- | --- | --- |
| A | FE (`src/`) + BE (`api/`) split, proxy, docker | Done |
| B | `docs/usage/00-access`, index, known-issues | Done |
| B | `docs/README.md` index | Done |
| B | `api/AGENTS.md` | Done |
| C | Documentation-first in root `AGENTS.md` | Done |
| C | Usage guides for Phases 1–4 modules | Started (see usage README) |
| D | `npm run smoke` API regression | Done |
| D | PR doc checkbox | Not in CI template yet |
| D | Merge module folders → `module.md` | Not started |