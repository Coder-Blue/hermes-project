# ADR 0004: Group call topology

- Status: Accepted
- Date: 2026-12-07

## Context

Hermes already starts one-to-one Sparks as peer-to-peer WebRTC calls. The
product now needs Rooms: Discord-like group calls with three to five
participants. A Room can mix strangers and friends and may be opened before or
after a friendship exists.

A full mesh sends one encoded stream from each participant to every other
participant. For five people that is four uplinks per person, which is fragile
on typical home upload bandwidth and makes per-participant controls expensive.

## Decision

Use a small SFU for group Rooms.

- The SFU owns the room media topology.
- The Hono server issues a short-lived, room-scoped SFU token after it
  authorizes membership and enforces the five-person cap.
- The client publishes one stream to the SFU and subscribes to the other
  participants.
- One-to-one Sparks may stay peer-to-peer with TURN fallback.
- TURN remains the connectivity fallback for both modes.

The first implementation can use a managed SFU such as LiveKit or Cloudflare
Calls. The server contract stays the same if the vendor changes.

## Rationale

- One uplink per participant instead of one per peer.
- Server-side control over subscriptions, mute, and room membership.
- Better quality on home networks at four or five participants.
- A clear place to enforce the cap and block eviction.

## Consequences

- A media server becomes a production dependency with its own cost and
  operations.
- The client needs a second media path: peer-to-peer for one-to-one and SFU for
  Rooms.
- SFU tokens must be short-lived and scoped to one room and one user.
- The server must never trust a client-supplied participant list.

## Alternatives considered

- **Full mesh for three to five:** simplest and works for a local demo, but
  upload bandwidth and fan-out grow quickly.
- **Full Discord-style voice infrastructure:** too large for the first release.
- **Server-side mixing:** higher latency and cost than an SFU for this size.

## Follow-ups

- Choose the SFU vendor and record the room-token contract.
- Add an emulator or local SFU profile for the first group-call slice.
- Test five participants on a constrained uplink before launch.
