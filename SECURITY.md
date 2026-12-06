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

### Camera and media

- Joining the queue starts a live video call. Camera and microphone begin with
  the session, and the user can turn either off at any time.
- The client shows a persistent indicator whenever capture is active.
- No server-side recording, frame sampling, or hidden screenshots.
- Reports contain session metadata and the reporter's description, not media.
- A user can stop capture, leave, and block from inside the Spark without a
  confirmation dialog.
- A Room admits three to five participants. The server enforces the cap and
  removes a blocked participant immediately.
- Group media uses an SFU with short-lived, room-scoped tokens.

### Identity and sessions

- Short-lived access tokens and rotating refresh tokens stored as hashes.
- Device and session list with revoke.
- Age verification is required before queue access.
- Rate limits on sign-in, OTP, queue join, decision, message send, and report.
- Never trust a user id from the request body. Resolve it from the token.

### Realtime authorization

- Every queue, Spark, Room, signaling, and chat frame is authorized against the
  authenticated user and session or room membership.
- Room membership and the participant cap are server-side decisions.
- Signaling messages are validated with Valibot and bounded in size.
- TURN credentials and SFU tokens are short-lived and scoped to a session or
  room.
- Reconnect is allowed only inside a grace window and only for the same user.

### Date mode

- Date mode is off by default and only applies to one-to-one Sparks.
- The user chooses which profile fields are matchable and which preferences to
  apply. The server does not infer sensitive traits.
- Compatibility scores and individual reasons stay private. A skip never sends
  a rejection event.
- Preference values are not logged and are never exposed to the other person.
- Either person can turn Date mode off at any time.

### Data

- Firebase is the primary data platform: Firestore for durable records,
  Realtime Database for queue and presence, Firebase Auth for phone and email
  identity, and Cloud Storage for avatars.
- The Firebase Admin SDK and service-account credentials are server-only. Never
  embed them in the Windows client.
- Deny direct client writes by default in Firestore and Realtime Database
  security rules. Allow only the narrow reads and writes the client truly needs.
- Enforce App Check on client-facing Firebase services.
- Validate ownership on the server as well as in security rules. A rule mistake
  must not become an authorization bypass.
- Message bodies, tokens, SDP, ICE candidates, and media are never logged.
- Reports are visible only to the reporter and the moderation role.
- Define a retention period for reports and blocked-pair metadata before
  launch. Do not keep data because it is convenient.
- Use Firestore transactions or batched writes for friendship, decision, and
  block transitions.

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
