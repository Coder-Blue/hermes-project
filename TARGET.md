# TARGET.md

This file records the product brief. It is not a description of what is already
implemented. `CODEBASE.md` describes the code that exists.

## Goal

Build Hermes, a Windows social app where strangers and friends can meet in a
short random video call, a profile-guided date match, or a small group room,
and, only by mutual choice, become friends who can chat and call each other
again.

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
7. Group rooms are first-class. Three to five people can share one call, whether
   they are strangers, friends, or a mix.
8. Date mode is opt-in. The matcher uses only the profile fields each user marks
   as matchable, and both people still choose whether to connect.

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

### 3. Date mode

Date mode is a toggle on the one-to-one queue. When it is enabled, the matcher
considers the profile fields the user marked as matchable, such as hobbies,
gender, language, age range, and smoking preference. The server produces a
compatible one-to-one Spark, and the call proceeds like any other Spark. If the
two people want to continue, they choose Connect. If not, either person skips to
the next person with no rejection signal.

### 4. Group room

A Room is a live group call for three to five people. It can be opened from a
Spark, a friendship, or a future Circle, and it can mix strangers and friends.
The room behaves like a small Discord server call:

- a shared participant list with join and leave events;
- per-person mute and camera controls;
- a hard cap of five participants;
- text chat alongside the call;
- leave, block, and report available to every participant;
- no recording and no hidden capture.

### 5. Mutual connect

When the Spark ends, each person answers "Connect?" privately. The server
records the decision. If both answers are yes within the decision window, a
friendship is created and both clients receive a match event. If not, no
rejection event is sent.

### 6. Friendship

Friends can:

- see each other's presence;
- exchange text messages with delivery state;
- start a direct call;
- mute, block, or remove the friendship;
- report a conversation.

### 7. Circles

Circles are future Discord-like shared spaces for friends. They are out of
scope for the first release, but the data model should not prevent them.

## Functional requirements

### Account and profile

- Sign in with a verified phone number or email. Phone-first is preferred for
  the Vietnamese market.
- Display name, avatar, short bio, languages, and optional interest tags.
- Optional date fields: matchable bio fields and explicit date preferences.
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
- Date mode may add profile filters to the one-to-one queue, but it never adds a
  public ranking or a rejection reason.

### Spark session

- Live WebRTC audio and video from the start of the session.
- Text chat alongside the call.
- Mute, camera toggle, leave, report, and block.
- Network-quality indicator and graceful downgrade to audio.
- No recording and no automatic screenshots.
- Session ends when either person leaves or the time limit is reached.

### Date mode

- Off by default. The user turns it on for one-to-one Sparks.
- The user chooses which profile fields may be used, such as hobbies, gender,
  language, age range, and smoking preference.
- Matching uses only explicit profile fields and explicit preferences. It does
  not infer sensitive traits.
- The server computes compatibility and returns a match. The score and the
  individual reasons stay private.
- Date mode affects one-to-one Sparks only. Group rooms are separate.
- A skip returns the user to the queue and never sends a rejection signal.
- Either person can turn Date mode off at any time.

### Group rooms

- A Room has three to five participants.
- A Room can be opened from a Spark, a friendship, or a future Circle, and can
  mix strangers and friends.
- The server enforces the participant cap and room membership.
- Every participant can mute, turn off camera, leave, block, and report.
- A block removes the blocked person from the Room immediately.
- The participant list shows join and leave events.
- Text chat runs alongside the call.
- Group media uses an SFU. TURN is still used for connectivity fallback.
- No recording, no frame sampling, and no hidden capture.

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
- Open a Room for three to five people.
- Block and report from the conversation.
- Removal is immediate for both sides.

### Safety and moderation

- Report categories: harassment, sexual content, minor, scam, hate, other.
- Reports attach the session id and the reporter's description, not media.
- Blocking is immediate and bidirectional.
- Repeated reports trigger review and temporary suspension.
- A user can hide their camera at any time.
- Group rooms are authorized per participant, and the server enforces the cap.
- Date mode uses only the fields a user marked as matchable. A skip never
  notifies the other person.
- Minors are not permitted. Suspected minor reports are prioritized.

## Non-functional requirements

- Windows 10 and Windows 11, x64.
- Cold start under three seconds on a mid-range laptop.
- The UI never blocks on network I/O.
- API p95 latency under 300 ms for non-media requests in the target region.
- Date mode match selection stays under 500 ms for the queue size target.
- Group rooms use an SFU and stay within the five-participant cap.
- Reconnect and resume after a short network drop.
- Server errors use stable machine-readable codes.
- Structured logs with request id and user id, never tokens or media.
- Accessibility: keyboard navigation, visible focus, screen-reader names,
  high-contrast support, and 44 px minimum touch targets where touch is used.
- Privacy: no third-party analytics on media, no recording, clear retention.

## Out of scope for the first release

- iOS and Android clients.
- Large community voice rooms above five participants.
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
10. Date mode matches on the profile fields the user marked as matchable, and a
    skip returns to the queue without a rejection event.
11. A Room accepts three to five participants, rejects the sixth, and shows join
    and leave events.
12. A block removes the blocked person from a Room immediately.
13. The server has request-level tests for every state transition.

## Verification

Every slice must leave reproducible evidence: lint output, format check,
typecheck, build output, test output, and a short manual or automated UI check.
A claim without command output is not evidence. See `CI_CD_PIPELINE.md`.
