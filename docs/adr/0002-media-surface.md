# ADR 0002: WebView2 media surface

- Status: Accepted
- Date: 2026-12-07
- Implementation: `apps/client/Main/Media`, `apps/client/Assets/Media`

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

Every bridge message has `v: 1`, a `type`, and a payload. Both sides validate
the protocol version and type before acting. The embedded page runs on the
`https://hermes.media` virtual host, navigation is restricted to that origin,
and camera and microphone permissions are granted only to it.

| Direction     | Type            | Purpose                                          |
| ------------- | --------------- | ------------------------------------------------ |
| native to web | `start-peer`    | Spark or call id, peer user, role, and ICE servers |
| native to web | `start-livekit` | Room scoped LiveKit URL and token                |
| native to web | `remote-sdp`    | remote offer or answer                           |
| native to web | `remote-ice`    | remote ICE candidate                             |
| native to web | `set-muted`     | change the microphone state                      |
| native to web | `set-camera`    | change the camera state                          |
| native to web | `quality`       | show connection quality and downgrade if needed  |
| native to web | `stop`          | stop capture and leave the call                  |
| web to native | `ready`         | local preview is ready                           |
| web to native | `sdp`           | local offer or answer                            |
| web to native | `ice`           | local ICE candidate                              |
| web to native | `quality-metrics` | peer RTP loss, round-trip time, and jitter     |
| web to native | `quality-level` | LiveKit connection quality                       |
| web to native | `state`         | microphone and camera state                      |
| web to native | `ended`         | the call ended inside the media page             |
| web to native | `error`         | permission, device, or connection failure        |

The bridge never carries the Hermes access token. The server issues short-lived
TURN credentials and session-scoped LiveKit tokens; the page clears them when
the call ends.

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

- Verify a two-user Spark and a group Room with real devices on Windows.
- Tune the quality thresholds against real network traces.
- Measure end-to-end latency and CPU on a mid-range Windows laptop.
- Document the WebView2 runtime installation and update path.
