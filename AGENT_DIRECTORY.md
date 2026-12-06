# AGENT_DIRECTORY.md

The agent pool may assign any available runtime to any role, provided the
reviewer is not the author of the change. Definitions are mirrored for
OpenCode (`.opencode/agents`), Codex (`.codex/agents`), and Antigravity plus
shared runtimes (`.agents/agents`).

## Roles

| Role                | Owns                                                             | Must not                                           |
| ------------------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| `architect`         | contracts, state machines, dependency order, issue slicing, ADRs | write feature code before the contract is stable   |
| `backend-engineer`  | Hono routes, services, domain rules, repositories, tests         | put business rules in middleware or routes         |
| `desktop-engineer`  | WinForms forms, presenters, typed clients, WebView2 bridge       | block the UI thread or put rules in click handlers |
| `realtime-engineer` | queue, presence, signaling, WebRTC/SFU/TURN integration              | trust client-supplied session membership           |
| `ui-engineer`       | WinForms layout, accessibility, Vietnamese copy, visual polish   | compute match or friendship rules in the view      |
| `integrator`        | cross-layer wiring, build fixes, hooks, CI, runtime config       | approve their own work                             |
| `reviewer`          | independent audit against every gate, including privacy          | author the reviewed change                         |
| `tester`            | Vitest, xUnit, regression fixtures, request-level tests          | weaken assertions to pass                          |
| `docs`              | AGENTS, CODEBASE, ADR, changelog, runbooks, evidence             | claim evidence that was not run                    |

## Skills per role

Load the skill before starting work it owns. The inventory and provenance live
in `SKILL.md`.

| Role                | Skills                                                                                                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `architect`         | `grill-me`, `improve-codebase-architecture`, `codebase-design`, `context7`, `graphify`                                                                                                   |
| `backend-engineer`  | `hono`, `typescript-best-practices`, `typescript-advanced-types`, `pragmatic-functional-programming`, `functional-programming-fundamentals`, `install-anti-slop`, `context7`, `graphify` |
| `desktop-engineer`  | `winforms-expert`, `modern-csharp`, `typescript-best-practices`, `context7`, `graphify`                                                                                                  |
| `realtime-engineer` | `hono`, `typescript-advanced-types`, `typescript-best-practices`, `pragmatic-functional-programming`, `context7`, `graphify`                                                             |
| `ui-engineer`       | `impeccable`, `design-taste-frontend`, `winforms-expert`, `modern-csharp`, `context7`                                                                                                    |
| `integrator`        | `hono`, `winforms-expert`, `github-actions`, `nix-best-practices`, `context7`, `graphify`                                                                                                |
| `reviewer`          | `thermo-nuclear-code-quality-review`, `untangle-codebase`, `install-anti-slop`, `codebase-design`, `typescript-best-practices`, `winforms-expert`, `graphify`                            |
| `tester`            | `typescript-best-practices`, `winforms-expert`, `github-actions`, `graphify`                                                                                                             |
| `docs`              | `codebase-design`, `context7`, `ponytail`, `caveman`, `graphify`                                                                                                                         |

Every role may use `find-skills` to discover an additional skill and `ponytail`
to keep the change minimal. `caveman` is a communication mode, not a coding
mode.

UI work also requires an `impeccable` audit and a `design-taste-frontend`
review. Library API questions use `context7` before reading `node_modules` or
guessing. Browser or runtime evidence uses the running client or server, not a
claim.

## Sequence

```text
Architecture -> Implementation -> Integration -> Independent review -> Merge
```

1. The architect slices work into atomic, dependency-ordered issues and records
   the contract in `CODEBASE.md` or `docs/adr/`.
2. The implementation role builds one vertical slice on
   `feat/issue-<id>-<slug>` with tests and evidence.
3. The integrator wires the slice, resolves configuration and build issues, and
   runs the full local gate.
4. A different agent reviews. The reviewer runs every gate in
   `CI_CD_PIPELINE.md`, records the command output, and requests changes or
   approves.
5. After merge, the docs role updates the changelog and verification record, and
   Graphify is re-indexed.

## Ownership boundaries

- `architect` and `docs` may touch contracts and documentation without touching
  feature behavior.
- `backend-engineer` owns `apps/server/src` but not the Windows client.
- `desktop-engineer` owns `apps/client` but not server contracts.
- `realtime-engineer` owns signaling and media integration on both sides of the
  documented contract.
- `reviewer` may read everything and write only review notes and evidence.
- No role edits another role's files to avoid a review conversation. Open an
  issue instead.

## Dispatch template

```text
Role: <role>
Read: AGENTS.md, CODEBASE.md, CODING_CONVENTION.md, TARGET.md
Skills: <skills from the role table>
Issue: <atomic outcome>
Paths: <owned files>
Constraints: user control, test-first, no emojis, files under 500 lines, Vietnamese UI,
  English code, anti-slop lint clean, no secrets, idempotent transitions
Acceptance: <observable behavior and test names>
Evidence: paste command output, test output, build result, and manual checks
```

## Review rules

- The reviewer is a different agent instance from the author.
- The reviewer checks the diff against `TARGET.md`, not only against tests.
- The reviewer checks privacy and safety impact for every Spark, chat, media,
  report, or block change.
- The reviewer does not approve a suppressed lint rule, a weakened assertion, or
  a missing evidence block.
- The reviewer records the exact commands and output in the pull request.
