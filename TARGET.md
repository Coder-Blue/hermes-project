# TARGET.md

This file records the product brief. It is not a description of what is already
implemented. `CODEBASE.md` describes the code that exists.

## Goal

Build Hermes, a Windows social app where strangers can meet in a short random
video call and, only by mutual choice, become friends who can chat and call
each other again.

The experience should feel closer to a friendly chance encounter than a
dating swipe queue. Attraction may be one reason people use it, but the core
promise is safe, low-pressure discovery with a real path from stranger to
friend.

## Audiences

- Vietnamese users aged 18 and older who want to meet new people from their
  phone or desktop.
- People who enjoy the spontaneity of random video chat and want easy mute,
  camera-off, and leave controls.
- Friend groups who later want shared spaces and voice rooms.

The first release targets Windows. Mobile and web clients are future work. The
API and conversation model must not assume a single client forever.

## Product principles

1. Control from the first second. Joining the queue starts a live video call
   immediately. Camera and microphone can be turned off at any time, and the
   side chat is always available during the call.
2. No public rejection. A declined connect is private. The other person sees
   "not this time", never a reason or a score.
3. Safety is product work. Report, block, mute, and leave are reachable during
   a Spark without ending the app.
4. Vietnamese first. Every user-facing string is Vietnamese. Code, identifiers,
   tests, and documentation are English.
5. Ephemeral by default. Calls are not recorded. Moderation evidence requires
   an explicit user action and a clear retention statement.
6. Small complete slices. One vertical outcome per branch, with evidence.

## Core loop

### 1. Join

The user signs in, completes a minimal profile, and sets availability and
preferences. Camera and microphone permissions are requested in context, not on
first launch.

### 2. Spark

The server places the user in a matchmaking queue. A Spark session pairs two
users and starts a live video call immediately:

- WebRTC audio and video start with the session;
- a text chat panel runs alongside the call;
- either person can mute, turn off camera, or leave instantly, with no
  confirmation dialog.

### 3. Mutual connect

When the Spark ends, each person answers "Connect?" privately. The server
records the decision. If both answers are yes within the decision window, a
friendship is created and both clients receive a match event. If not, no
rejection event is sent.

### 4. Friendship

Friends can:

- see each other's presence;
- exchange text messages with delivery state;
- start a direct call;
- mute, block, or remove the friendship;
- report a conversation.

### 5. Circles

Circles are future Discord-like shared spaces for friends. They are out of
scope for the first release, but the data model should not prevent them.

## Functional requirements

### Account and profile

- Sign in with a verified phone number or email. Phone-first is preferred for
  the Vietnamese market.
- Display name, avatar, short bio, languages, and optional interest tags.
- Age gate at 18 or older. The client must not allow a session without a
  completed age check.
- Device and session list with revoke.
- Block list and report history.

### Matchmaking

- One active Spark at a time per user.
- Queue cancellation is immediate.
- A user who repeatedly leaves immediately after matching receives a cooldown.
- Matching must not pair blocked users, the same pair twice in a row, or
  accounts under moderation.
- The server is the source of truth for queue, session, and decision state.
- Reconnect within a short grace window restores the same session.

### Spark session

- Live WebRTC audio and video from the start of the session.
- Text chat alongside the call.
- Mute, camera toggle, leave, report, and block.
- Network-quality indicator and graceful downgrade to audio.
- No recording and no automatic screenshots.
- Session ends when either person leaves or the time limit is reached.

### Mutual connect

- Private decision with a bounded window.
- Idempotent decision submission.
- Friendship creation is atomic and exactly once.
- No notification that reveals a one-sided decision.

### Friendship and chat

- Conversation list ordered by recent activity.
- Text messages, timestamps, delivery and read state.
- Typing indicator and presence.
- Message history pagination.
- Direct call from the conversation.
- Block and report from the conversation.
- Removal is immediate for both sides.

### Safety and moderation

- Report categories: harassment, sexual content, minor, scam, hate, other.
- Reports attach the session id and the reporter's description, not media.
- Blocking is immediate and bidirectional.
- Repeated reports trigger review and temporary suspension.
- A user can hide their camera at any time.
- Minors are not permitted. Suspected minor reports are prioritized.

## Non-functional requirements

- Windows 10 and Windows 11, x64.
- Cold start under three seconds on a mid-range laptop.
- The UI never blocks on network I/O.
- API p95 latency under 300 ms for non-media requests in the target region.
- Reconnect and resume after a short network drop.
- Server errors use stable machine-readable codes.
- Structured logs with request id and user id, never tokens or media.
- Accessibility: keyboard navigation, visible focus, screen-reader names,
  high-contrast support, and 44 px minimum touch targets where touch is used.
- Privacy: no third-party analytics on media, no recording, clear retention.

## Out of scope for the first release

- iOS and Android clients.
- Group video calls.
- Circles and community moderation.
- Payments, gifts, and subscriptions.
- Recommendation ranking based on attractiveness.
- Public profiles and follower graphs.

## Acceptance criteria for the first vertical slice

A reviewer can run the Windows client and the server locally and observe:

1. A user can join the queue and be paired with a second local test user.
2. Both users enter a live video call immediately.
3. Text chat works alongside the video call.
4. Either user can mute, turn off camera, or leave without a confirmation dialog.
5. Both users can submit a private connect decision.
6. A mutual yes creates exactly one friendship and both clients show it.
7. A one-sided yes creates no friendship and no rejection event.
8. A friend can send a message and start a direct call.
9. Blocking prevents future matching and messaging immediately.
10. The server has request-level tests for every state transition.

## Verification

Every slice must leave reproducible evidence: lint output, format check,
typecheck, build output, test output, and a short manual or automated UI check.
A claim without command output is not evidence. See `CI_CD_PIPELINE.md`.
