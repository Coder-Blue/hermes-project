# ADR 0002: WebView2 media surface

- Status: Proposed
- Date: 2026-12-07

## Context

The Windows client is WinForms on .NET 10. It needs camera and microphone
capture, a WebRTC peer connection, and a video render surface. Implementing
WebRTC natively in .NET means choosing and maintaining a native stack, handling
codecs, echo cancellation, device permissions, and TURN behavior.

The product also needs a native shell for navigation, chat, friendship, and
settings. A full web app would solve media but fail the native Windows client
requirement.

## Decision

Host the media experience in a `WebView2` control inside the WinForms client.

- WinForms owns the app shell, navigation, chat, friendship, settings, and
  native notifications.
- The embedded page owns camera and microphone capture, the WebRTC peer
  connection, and the remote video render.
- The two sides communicate through a narrow, versioned message bridge.
- The server issues short-lived TURN credentials and relays signaling. Media
  stays peer-to-peer when possible and falls back to TURN.

## Bridge contract

Every bridge message has a `type`, `version`, and payload. Both sides validate
the type, size, and session id before acting.

Planned message types:

| Direction     | Type            | Purpose                                         |
| ------------- | --------------- | ----------------------------------------------- |
| native to web | `session.start` | pass Spark id, signaling URL, and TURN config   |
| native to web | `media.start`   | start capture when the Spark is active          |
| native to web | `media.stop`    | stop capture and release devices                |
| web to native | `media.ready`   | local preview is ready                          |
| web to native | `media.error`   | permission, device, or connection failure       |
| web to native | `peer.state`    | connection state and quality                    |
| either        | `session.end`   | end the Spark and tear down the peer connection |

The bridge never carries access tokens in a URL. Use a short-lived,
session-scoped credential and clear it when the Spark ends.

## Rationale

- Reuses a mature WebRTC implementation.
- Keeps the native shell and the Windows integration.
- Avoids a native codec and device maintenance burden in the first release.
- Allows the media page to be tested in a normal browser harness.

## Consequences

- The app ships a WebView2 runtime dependency. Windows 10 and 11 usually have
  it; the installer must handle the evergreen runtime.
- The bridge is a security boundary. Validate every message and restrict
  navigation to the trusted media origin.
- The media page must not have broad native privileges. Expose only the bridge
  messages it needs.
- Group Rooms use a separate SFU media path; see ADR 0004.
- Media capture permissions are controlled by WebView2 and Windows. The user
  must see a clear indicator and be able to stop capture immediately.
- If WebView2 cannot meet latency or device requirements, revisit this ADR
  before building a native WebRTC stack.

## Alternatives considered

- **Native WebRTC library (for example SIPSorcery):** more control and no
  embedded browser, but higher implementation and maintenance cost.
- **Full web client in a browser:** simplest media path, but not a native
  Windows app.
- **Electron or Tauri:** a different desktop stack; see ADR 0001.

## Follow-ups

- Prove the bridge with a two-user local Spark before building chat.
- Measure end-to-end latency and CPU on a mid-range Windows laptop.
- Document the WebView2 runtime installation and update path.
