## Summary

Describe the user-visible or system-visible outcome and why it belongs in
Hermes.

Closes #

## Type of change

- [ ] Bug fix
- [ ] New feature
- [ ] Realtime or media change
- [ ] Refactor with no behavior change
- [ ] Documentation or agent guidance
- [ ] Tooling, CI, or dependency update

## Layer check

- [ ] `apps/server/src/domain` stays pure and free of Hono, Firebase Admin SDK, and WebSocket types
- [ ] Routes validate input and call a service; no business rules in handlers
- [ ] No new file over 500 lines
- [ ] User-facing copy is Vietnamese and colocated with its view
- [ ] No emoji in code, docs, UI, or commits
- [ ] No secret, token, SDP, ICE candidate, or message body in logs
- [ ] Consent, block, report, and age-gate behavior did not regress
- [ ] Group rooms enforce the five-person cap and authorize every participant
- [ ] Date mode uses only opt-in profile fields and never exposes a score
- [ ] The new behavior was driven by a test written before the implementation

## Gates and evidence

Paste the command output or link the workflow run. A claim without evidence is
not accepted.

- [ ] `pnpm lint`
- [ ] `pnpm format:check`
- [ ] `pnpm typecheck`
- [ ] `pnpm check:lines`
- [ ] `pnpm check:emoji`
- [ ] `pnpm --dir apps/server test`
- [ ] `dotnet format apps/client/client.csproj --verify-no-changes`
- [ ] `dotnet build apps/client/client.csproj -warnaserror`

## Privacy and safety

- [ ] The call starts with camera and microphone active and both can be toggled
- [ ] Joining the queue is explicit consent to a live call
- [ ] Leaving, blocking, and reporting are reachable during a Spark
- [ ] No recording, frame sampling, or hidden screenshot was added
- [ ] Report data contains only what the reporter chose to submit

## Manual checks

Describe the two-user scenario, the refusal path, and the network-drop behavior
you checked. Attach screenshots or a short trace when useful.

## Review

- [ ] The reviewer is a different agent or human from the author
- [ ] The reviewer recorded the commands and output they ran
