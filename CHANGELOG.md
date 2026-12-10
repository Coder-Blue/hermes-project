# Changelog

All notable changes to this project are documented here. The format follows
Keep a Changelog and the project uses Conventional Commits.

## Unreleased

### Added

- Initial Windows client scaffold on .NET 10 WinForms.
- Hono server with a welcome route, health route, local Node entry point, and
  Vitest request-level smoke tests.
- Repository tooling: oxlint, oxfmt, vendored anti-slop rules, Lefthook, file
  budget, and emoji audit.
- TypeScript and C# lint workflows with named GitHub environments.
- Dependabot configuration for the root, server, client, and GitHub Actions.
- Agent documentation: `AGENTS.md`, `AGENT_DIRECTORY.md`,
  `CODING_CONVENTION.md`, `CODEBASE.md`, `TARGET.md`, and `SKILL.md`.
- Human documentation: `README.md`, `CONTRIBUTE.md`, `SECURITY.md`,
  `CI_CD_PIPELINE.md`, and `docs/`.
- Graphify integration for OpenCode, Codex, and Antigravity.
- Shared skill set for architecture, TypeScript, Hono, WinForms, modern C#,
  UI polish, review, and documentation.
- Architecture decision records for the initial stack, the media surface, the
  Firebase data platform, group call topology, and date mode matching.
- Test-first rule for the agent system: always write a failing test before
  implementing anything.
- Date mode and group Rooms for three to five participants.
- Removed `.github/CODEOWNERS`; the project is a student group, not a
  single-owner repository.

### Changed

- Reduced pull request 26 to a minimal Hono 5 server baseline: Firebase
  adapters and configuration moved to the Firebase contributor's milestones,
  unfinished feature routes removed, Valibot body, path, and query parsing
  added, and 26 focused tests with coverage thresholds.
- Upgraded Hono to 5, refreshed TypeScript, Vitest, oxlint, oxfmt, Lefthook,
  and pnpm, and removed `firebase-admin` from the server baseline.
- Recorded the pull request review in `PROBLEMS.md` and the contributor
  milestones in `PROBLEMS-TASKS.md`.
