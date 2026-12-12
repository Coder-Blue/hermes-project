# Independent review: Firebase chat F7

Date: 2026-12-12. Reviewer: separate instance from the implementation author.
Branch: `feat/firebase-f7`, based on merged `origin/main` at `380e681`.
Workspace: the dedicated `firebase-f7/hermes-project` Codex worktree.

## Code review result

No blocking findings in the reviewed F7 source, tests, or index configuration.
Only this review record was authored by the reviewer. The user's unfinished
merge in `D:\hermes-project` was not accessed or altered. No source, test,
index, ref, commit, push, PR, merge, deployment, or production data mutation
was performed by the reviewer.

The new message adapter implements the existing M5 port. Messages are scoped
to `conversations/<id>/messages/<id>` and use validated snake_case documents.
Parent identity and stored conversation identity are checked. Invalid paths,
corrupt stored records, and provider failures return safe errors without
message bodies or raw provider details. No new logging or media capture exists.

Creation reads the parent and existing message in one Firestore transaction,
authorizes the sender against parent membership, preserves the first duplicate,
and commits the message with monotonic parent activity. Missing/corrupt parents
and nonmembers cannot leave a partial message write. Receipts validate the
recipient's membership and apply the existing domain rules in a transaction;
concurrent retries preserve delivery/read state and report only changed ids.

The query uses descending `sent_at` and document id, plus both cursor values
and one lookahead row. Emulator tests cover equal timestamps, deletion of a
cursor boundary, newer inserts, missing ids, and conversation isolation. The
new composite index matches the equality filter and descending query fields.
The emulator does not prove deployed composite-index readiness; deployment and
production query validation are still pending.

The SDK-compatible structural client follows the existing F6 approach without
unsafe casts or changes to shared ports. Repository methods close over their
helpers and remain callable independently, as the regression test verifies.
No structural or dependency-direction regression warrants a broader refactor.
No assertion, lint rule, or coverage threshold was weakened.

## Independent gates

All commands below ran in the dedicated F7 worktree, not the conflicting root.

```text
pnpm quality
All matched files use the correct format.
tsc -p tsconfig.json --noEmit && tsc -p tsconfig.test.json --noEmit
Line budget: OK (282 owned files at or below 500 lines)
Emoji audit: OK (302 text files scanned)
QUALITY_EXIT=0

pnpm --dir apps/server test:coverage
Test Files 45 passed (45); Tests 316 passed (316)
Statements 93.43%; branches 86.97%; functions 95.95%; lines 93.38%
COVERAGE_EXIT=0

pnpm --dir apps/server build
tsc -p tsconfig.json
BUILD_EXIT=0

pnpm --dir apps/server test:emulator
Test Files 8 passed (8); Tests 61 passed (61)
Script exited successfully (code 0)
EMULATOR_EXIT=0

git diff --exit-code origin/main -- apps/client apps/server/src/app.ts apps/server/src/domain apps/server/src/services apps/server/src/routes apps/server/src/repositories/firebase/block-repository.ts apps/server/src/repositories/firebase/conversation-repository.ts
PROTECTED_EXIT=0

git diff --exit-code 42cb403 HEAD -- apps/client
CLIENT_TREE_EXIT=0
```

The real SDK suite includes twelve F7 tests and the unchanged shared message
repository contract. Named emulator databases isolate chat/message fixtures.
The HTTP tests inject the prepared Firebase adapters, verify persistence across
app instances, and refuse outsider, blocked, or removed-friendship access.
The process used local Java 21 and demo project `demo-hermes`; all emulator
processes launched by the reviewer stopped successfully.

C# gate evidence is explicitly reused after proving the client tree unchanged
from `42cb403`: the earlier independent restore/format/build passed with zero
warnings/errors and all 119 tests passed. This is not a fresh F7 client run.
The F7 slices do not change CI workflows or the existing F6 adapters.

## Handoff limits

Default startup remains in-memory. Injected-adapter tests do not claim runtime
selection, deployed rules/indexes, production readiness, or public API hosting.
Friendship and block policy remains in the unchanged M5 service. Existing
per-conversation block lookups are not eliminated by this message adapter;
P-30's remaining batch-port/service work must stay explicit in the handoff.

No repeated F6 work, real messages, provider secrets, SDP, ICE candidates, or
media were introduced. Graphify is unavailable and no graph cache exists, so
graph re-indexing is not claimed as a passed check.

Final documentation review confirmed `docs/FIREBASE-CHAT.md` and
`docs/verification/firebase-chat-f7.md` accurately separate local adapter
evidence from pending composition, index deployment, and the P-30 batch port.
The scoped CODEBASE/task/finding edits preserve those limits. After adding the
review record, `pnpm check:lines` passed for 285 owned files and
`pnpm check:emoji` passed for 305 text files. Both `git diff --check` and
`git diff --cached --check` passed. No implementation changed after the gates;
the final test-only JSON typing refinement does not change its index assertion.
