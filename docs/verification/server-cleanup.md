# Server cleanup: shared helpers and boundaries

Date: 2026-12-12
Branch: `refactor/server-cleanup`
Base: `main` at `00cdb11` (M4, F1-F6 merged)

## Goal

Reduce duplication in `apps/server` without changing routes, services, repository
contracts, or provider behavior. The refactor extracts repeated pure logic and
shared boundary types; it does not add a feature.

## Test-first evidence

New focused tests were added before the shared modules existed. The targeted run
failed for the expected reasons:

```text
pnpm --dir apps/server exec vitest run tests/domain/matching.test.ts tests/services/eligibility.test.ts tests/schemas/text.test.ts
FAIL tests/domain/matching.test.ts > classifies live Spark states and participating users
TypeError: isLiveSpark is not a function
FAIL tests/services/eligibility.test.ts
Error: Cannot find module '../../src/services/eligibility.js'
FAIL tests/schemas/text.test.ts
Error: Cannot find module '../../src/schemas/text.js'
Test Files 3 failed (3)
EXIT 1
```

After the extraction, the same files pass (20 tests).

## Changes

- `src/schemas/text.ts` now owns `hasControlCharacter`; the realtime, Firestore
  Spark, and Firestore social schemas import it instead of defining three copies.
- `src/services/eligibility.ts` now owns `resolveEligibleUser(users, uid)`;
  `profile-service`, `spark-service`, and `social-service` call it instead of
  repeating the suspended/unverified check.
- `src/domain/matching.ts` now owns `isLiveSpark` and `isUserInLiveSpark`; the
  in-memory and Firestore Spark repositories share them.
- `spark-service` uses the existing `toCanonicalUserPair(...).pairId` instead of
  a second pair-key helper.
- `firestore-boundary.ts` now owns the shared `FirestoreDocumentSnapshotLike`
  type; Spark, social, user, and profile document decoders reuse it instead of
  repeating the same `Pick<DocumentSnapshot, ...>` shape.
- The reusable non-Valibot types are declared in `src/types/`: `domain.ts`,
  `repositories.ts`, `services.ts`, `runtime.ts`, `http.ts`, and `firebase.ts`.
  Source modules re-export them for existing importers. The only declarations
  left outside `src/types` are the Valibot-inferred Firestore/Realtime document
  types, which stay with their schemas.
- `tests/types/barrel.test.ts` compiles representative imports from the barrel.
- `CODEBASE.md` names `eligibility.ts`, `text.ts`, `types/`, and the new test
  locations.

No route, service signature, repository port, schema field, error code, or
response payload changed.

## Gates

```text
pnpm quality
oxlint: clean
oxfmt: All matched files use the correct format
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (261 owned files at or below 500 lines)
Emoji audit: OK (281 text files scanned)
EXIT 0

pnpm --dir apps/server test
Test Files  37 passed (37)
Tests       258 passed (258)

pnpm --dir apps/server test:coverage
Statements 92.24% (1700/1843); Branches 85.5% (944/1104)
Functions 94.27% (395/419); Lines 92.19% (1677/1819)

pnpm --dir apps/server build
EXIT 0; dist has no *.test.js and no *.contract.js

pnpm --dir apps/server test:emulator (Temurin 21.0.13.1, project demo-hermes)
Test Files  5 passed (5)
Tests       49 passed (49)

actionlint .github/workflows/vitest.yml .github/workflows/firebase-emulator-tests.yml
EXIT 0

dotnet format apps/client/client.slnx --verify-no-changes
EXIT 0

dotnet build apps/client/client.csproj -warnaserror
0 Warning(s), 0 Error(s)

dotnet test apps/client/client.slnx
Passed: 119; Failed: 0; Skipped: 0
```

CI status for the reviewed head is recorded in the pull request.

## Residual cleanup

- The M4 `SocialService` still calls standalone block and friendship ports; the
  F6 atomic transaction factory is a composition handoff, not part of this
  refactor.
- The per-adapter narrow Firestore client types remain because their transaction
  write types differ. Only the shared snapshot type was centralized.
- Default composition and staging remain F10.
