# Authentication API

**Last updated:** 2026-11-28  
**Status:** Implemented (Phase 1 baseline)

Base path: `/api/v1/auth`  
Implementation: `api/src/routes/auth.ts`

## POST `/register`

Creates a user account and establishes a session.

### Request body

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `email` | string | yes | Lowercased server-side |
| `password` | string | yes | Min length 10 |
| `firstName` | string | yes | |
| `lastName` | string | yes | |
| `middleName` | string | no | |
| `accountType` | enum | yes | Values from `REGISTRATION_ACCOUNT_TYPE_VALUES` — see `api/src/lib/registration-account-types.ts` |
| `licenseNumber` | string | if doctor | Required when `accountType` is `doctor` (min 3 chars) |

### Response

`201` — `{ data: { userId, email } }` + `Set-Cookie: medicore_session`

## POST `/login`

| Field | Type |
| --- | --- |
| `email` | string |
| `password` | string |

`200` — `{ data: { userId } }` + session cookie.

## POST `/logout`

`200` — clears session cookie.

## GET `/me`

Requires session. Returns account, person name, optional doctor profile, `practiceIds`, `staffMemberships`.

## POST `/doctor-profile`

Requires session. Late onboarding for users who registered without a doctor profile (edge path).