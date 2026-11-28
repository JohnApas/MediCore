# Security baseline (plan §9)

**Status:** Active — pre-pilot engineering checklist  
**Last updated:** 2026-11-28

Engineering controls implemented in the repo vs items that still need
infrastructure or legal review before real patient data.

## Implemented in code

| Control | Where |
| --- | --- |
| Server-side authorization on scoped routes | `api/src/lib/permissions.ts`, route handlers |
| Doctor-only clinical APIs | `assertDoctorOnlyPatientAccess` |
| Session cookie auth | `medicore_session`, `api/src/lib/session.ts` |
| Login rate limit | `assertWithinRateLimit` on `POST /auth/login` |
| Practice isolation on reads | `practiceId` query/body matched to resource |
| Explicit DTOs (no mass assignment) | Zod validators per route |
| Append-only audit writes | `api/src/lib/audit.ts` |
| Signed clinical record protection | Draft-only patch; amendments create versions |
| Demographic approval separation | Doctors-only approve; staff blocked |

## Automated checks (Phase 7)

| Command | Purpose |
| --- | --- |
| `npm run test:api` | Permission, lifecycle, and login rate-limit unit tests |
| `npm run smoke` | End-to-end Phases 1–6 API flow |
| `npm run smoke:security` | Isolation, doctor-only, signed-record negatives |

## Not yet implemented (track before production PHI)

| Item | Notes |
| --- | --- |
| TLS termination | Required in deployed environments |
| Encryption at rest | Postgres / volume policy (hosting choice) |
| MFA for doctors | Plan recommends; not in MVP UI |
| Backup/restore runbook | See `docs/dev/pilot-readiness.md` |
| NPC / DPA legal review | Non-technical; mandatory before live PHI |
| Incident response playbook | `docs/incidents/` when needed |

## Agent rule

UI hiding is **not** a security control. Every new route must call the
shared permission helpers and return 403/404 consistently.