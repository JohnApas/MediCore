# Staff memberships

**Status:** Implemented (Phase 1 baseline)  
**Phase:** 1

## Purpose

Invite staff to a practice, accept invitations, revoke access. One staff user may hold multiple practice memberships.

## Canonical docs

| Doc | Use when |
| --- | --- |
| [workflows.md](workflows.md) | Invites, accept flow, practice staff roles |
| [authentication/workflows.md](../authentication/workflows.md) | Staff **account type** at register vs practice **role** |

## Entry points

| Surface | Location |
| --- | --- |
| Frontend | `src/app/practices/PracticeStaffPage.tsx`, `src/app/auth/AcceptInvitePage.tsx` |
| API | Invitations and `practice_staff_memberships` routes under `/api/v1` |
| Practice role constants | `src/utilities/constants/practice-staff-roles.ts` |

## Permissions

Only practice doctors may invite or change staff membership status. Revocation is audited.

## Changelog

- 2026-11-28: Invitations with hashed tokens, accept flow, revoke via PATCH membership.