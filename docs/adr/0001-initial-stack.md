# ADR 0001: Initial stack

- Status: Accepted
- Date: 2026-12-07

## Context

Hermes needs a native Windows client, a realtime backend, and a small team that
values fast iteration and clear boundaries. The first release is a random
one-to-one video Spark with mutual connect, friendship, chat, and call-back.

The team already has a .NET WinForms client scaffold and a Hono TypeScript
server scaffold in the repository. We need to decide whether to keep that split
or replace it before product code accumulates.

## Decision

Keep the split:

- **Client:** .NET 10, C# 14, WinForms. The client owns navigation, profile,
  queue, chat, friendship, settings, and native Windows integration.
- **Server:** Node.js 24, TypeScript, Hono, `@hono/node-server` for local
  development. The server owns identity, matchmaking, Spark state, decisions,
  friendship, chat, reports, and signaling.
- **Media:** WebRTC for audio and video, with a WebView2 media surface inside
  the WinForms client. See ADR 0002.
- **Data:** PostgreSQL for durable records and Redis for queue and presence.
- **Validation:** Valibot at server boundaries.
- **Tests:** Vitest for the server; xUnit for the client when the first test
  project lands.
- **Tooling:** oxlint, oxfmt, vendored anti-slop rules, Lefthook, `dotnet format`.

## Rationale

- WinForms is a good fit for a Windows-only desktop utility with native
  notifications, tray behavior, and device access.
- Hono is small, fast, and testable with `app.request()`. It keeps the server
  surface explicit.
- TypeScript and C# are both strong at their layer. A shared HTTP and WebSocket
  contract is simpler than forcing one language across both.
- WebRTC is the right media transport. A native WebRTC stack in .NET is costly;
  WebView2 lets us use the browser implementation while keeping the app shell
  native.

## Consequences

- Two toolchains, two dependency graphs, and two lint commands.
- The API contract needs an explicit OpenAPI or equivalent artifact so the C#
  client and TypeScript server do not drift.
- Long-lived WebSocket signaling may not fit a serverless runtime. Choose a
  runtime that supports persistent connections, or split signaling into a
  dedicated service.
- The WebView2 media surface adds a bridge contract that must be versioned and
  validated.
- The team must keep the server domain free of Hono and database types.

## Alternatives considered

- **Electron or Tauri client:** one language and easier WebRTC, but a heavier
  desktop footprint and a weaker native Windows story.
- **ASP.NET Core with SignalR:** one language across client and server, but a
  larger server surface and a different hiring profile.
- **Fully web app:** fastest to ship, but it does not meet the native Windows
  client requirement.

## Follow-ups

- Define the API contract format before the first client integration.
- Choose the signaling runtime before the first multi-user test.
- Record the database and Redis adapters in a separate ADR when they land.
