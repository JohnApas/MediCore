# Landing (marketing)

This route is implemented; detailed specs are not yet split into `docs/modules/`.

## Summary

Public marketing landing at `/` — hero, features, practice section, footer.
No auth. Brand palette and logo per `src/utilities/constants/brand.ts`.

## Entry points

| File | Role |
| --- | --- |
| `src/app/landing/LandingPage.tsx` | Page shell |
| `src/components/organisms/landing/*` | Sections |

## Gotchas

- Logo: `/medicore-logo.png` in `public/`
- Do not add colors outside the five brand tokens

## Related docs

- [`docs/usage/00-access.md`](../../../docs/usage/00-access.md)
- [`AGENTS.md`](../../../AGENTS.md) (UI stack)