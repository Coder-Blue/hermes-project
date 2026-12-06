# ADR 0005: Date mode matching

- Status: Accepted
- Date: 2026-12-07

## Context

Users can turn on Date mode to get a more compatible one-to-one Spark. The
matcher may consider profile fields such as hobbies, gender, language, age
range, and smoking preference. The feature must not become a hidden
attractiveness score or infer sensitive traits the user did not provide.

## Decision

Date mode is an opt-in filter on the one-to-one queue.

- Off by default. The user turns it on when they want a date-oriented Spark.
- The user selects which profile fields are matchable and sets explicit
  preferences.
- The server matches only on those fields. It does not infer gender, ethnicity,
  health, income, or any other sensitive trait.
- Compatibility is computed server-side. The score and individual reasons stay
  private and are not sent to the other person.
- Date mode still uses the same mutual connect rule. A skip returns to the
  queue and sends no rejection event.
- The user can edit or clear their matchable fields and turn Date mode off at
  any time.

## Matching shape

```text
queue entry
  -> hard filters (blocked, age gate, moderation, preferences)
  -> score on explicit matchable fields
  -> pick the highest compatible eligible candidate
  -> open a normal one-to-one Spark
```

The first release can use a simple weighted score over shared interests,
language, age range, and smoking preference. The weights stay in the domain
constants and are covered by table tests.

## Consequences

- Profile completion matters more in Date mode. The client should explain which
  fields are used.
- A small queue can produce weak matches. Fall back to the normal random queue
  rather than showing no one.
- Bias can enter through the chosen fields. Keep the field list explicit,
  user-editable, and reviewed before adding a new signal.
- Preferences and scores must not appear in logs or public documents.

## Alternatives considered

- **Free-text profile embedding:** richer but opaque, hard to explain, and easy
  to infer sensitive traits.
- **Public compatibility score:** creates ranking pressure and rejection cues.
- **No date mode:** simpler, but does not meet the product request.

## Follow-ups

- Define the exact matchable field list and default weights.
- Add table tests for hard filters, shared interests, and the fallback path.
- Add a privacy review before exposing any new profile field.
