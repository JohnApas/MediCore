# Module documentation

Each business module has **one canonical file**:

```text
docs/modules/<name>/module.md
```

Template and agent rules: [`docs/ai/documentation-rules.md`](../ai/documentation-rules.md).

## Browser guides (FE)

Operator steps live under `docs/usage/<area>/`, not inside `docs/modules/`.

## Module index

| Module | `module.md` |
| --- | --- |
| authentication | Yes |
| practices | Yes |
| staff | Yes |
| patients | Yes |
| demographics | Yes |
| icd10 | Yes |
| medical-history | Yes |
| clinical-records | Yes |
| audit | Yes |

**Complete** — do not add new split files (`workflows.md`, `changelog.md`, …). Update sections inside `module.md` and bump `last_reviewed`.

## New modules

Create `module.md` + usage guide in the same PR as first implementation.