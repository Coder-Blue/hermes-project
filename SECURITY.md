# Security

## Reporting

Do not open a public issue for a vulnerability. Use the private security
advisory flow on GitHub for this repository.

Include the affected area (client, server, signaling, media, auth), a
reproduction, and the impact. Do not include other people's personal data,
recordings, or credentials.

## Scope

Hermes connects strangers over live video. The relevant risks are not only
server compromise:

- a minor bypassing the age gate;
- non-consensual recording or screenshots by the other person;
- sextortion, grooming, harassment, hate, and scam behavior;
- doxxing through profile, chat, or call metadata;
- signaling spoofing or joining a Spark the user does not belong to;
- token theft and session fixation;
- TURN credential abuse and traffic amplification;
- report data leaking more than the reporter intended;
- dependency or build supply-chain compromise.

## Controls

### Consent and media

- Camera and microphone start off. Media starts only after both people reveal.
- The client shows a persistent indicator whenever capture is active.
- No server-side recording, frame sampling, or hidden screenshots.
- Reports contain session metadata and the reporter's description, not media.
- A user can stop capture, leave, and block from inside the Spark without a
  confirmation dialog.

### Identity and sessions

- Short-lived access tokens and rotating refresh tokens stored as hashes.
- Device and session list with revoke.
- Age verification is required before queue access.
- Rate limits on sign-in, OTP, queue join, decision, message send, and report.
- Never trust a user id from the request body. Resolve it from the token.

### Realtime authorization

- Every queue, Spark, signaling, and chat frame is authorized against the
  authenticated user and session membership.
- Signaling messages are validated with Valibot and bounded in size.
- TURN credentials are short-lived and scoped to a session.
- Reconnect is allowed only inside a grace window and only for the same user.

### Data

- PostgreSQL for durable records, Redis for queue and presence.
- Parameterized SQL only.
- Message bodies, tokens, SDP, ICE candidates, and media are never logged.
- Reports are visible only to the reporter and the moderation role.
- Define a retention period for reports and blocked-pair metadata before
  launch. Do not keep data because it is convenient.

### Client

- `HttpClient` uses HTTPS and a bounded timeout.
- Certificate validation is never disabled.
- WebView2 navigation is restricted to the trusted media origin.
- The bridge between WinForms and WebView2 validates message type, size, and
  session id on both sides.
- No secrets are embedded in the client binary.

### Supply chain

- Dependencies are pinned by lockfiles.
- `pnpm audit` and NuGet vulnerability review are part of release review.
- GitHub Actions use pinned major versions and least-privilege permissions.
- Dependabot opens grouped updates for review; it does not auto-merge.

## Out of scope for the first release

- End-to-end encrypted group chat.
- Automatic live-video moderation.
- Payment or gift flows.
- Public profiles and follower graphs.

These features need a separate threat model before implementation.
