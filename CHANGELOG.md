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
- Server M1-M9 slices: age gate, profile and Date mode, queue and matching,
  decisions and friendship, chat, rooms, realtime signaling, direct calls, SFU
  boundary, rate limits, body limits, security headers, and structured logs.
- Firebase F1-F10 adapters, security rules, emulator coverage, staging
  deployment, and the Firestore/Realtime Database composition behind
  `PERSISTENCE=firestore`.
- Windows client Application and Infrastructure layers: typed HTTP client,
  Firebase and dev auth gateways, token refresh, server-backed sign-in, age
  verification, friends/presence, chats and read receipts, queue/Date mode,
  rooms, decisions, reports, blocks, direct-call invites, and authenticated
  realtime domain events.
- Prometheus `/metrics`, the `smoke` command, and an optional
  Prometheus/Grafana overlay for latency and error-code dashboards.
- `client-build.yml` release pipeline that produces a portable zip and an Inno
  Setup `.exe` installer on `v*` tags and publishes a GitHub Release.
- `server-image.yml` GHCR image pipeline, Dockerfile, compose stack, Caddy
  reverse proxy, systemd unit, and VPS runbooks.
- Integration and release documentation in `docs/INTEGRATION.md`,
  `docs/DEPLOY.md`, and `docs/RELEASE-CLIENT.md`.

### Changed

- Reduced pull request 26 to a minimal Hono 5 server baseline: Firebase
  adapters and configuration moved to the Firebase contributor's milestones,
  unfinished feature routes removed, Valibot body, path, and query parsing
  added, and 26 focused tests with coverage thresholds.
- Upgraded Hono to 5, refreshed TypeScript, Vitest, oxlint, oxfmt, Lefthook,
  and pnpm.
- Completed the PR 26 review actions and removed the working records
  `PROBLEMS.md` and `PROBLEMS-TASKS.md`; their durable outcomes now live in
  `CODEBASE.md`, `CI_CD_PIPELINE.md`, and `docs/VERIFICATION.md`.
