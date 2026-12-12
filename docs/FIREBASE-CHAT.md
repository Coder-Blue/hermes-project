# Firestore conversations and messages (F7)

Owner: iamzyzy (Vy Phan). Server composition handoff: Carliouz (Phuc).
Branch: `feat/firebase-f7`. Base: `380e681`, after M5 merged in PR 43.

## Storage and existing contracts

F7 implements the published M5 `MessageRepository` without changing its port,
domain rules, routes, services, or application composition. The existing F6
conversation repository continues to store `conversations/<conversationId>`
with membership and activity metadata. Messages live in its subcollection:

```text
conversations/<conversationId>/messages/<messageId>
  conversation_id, sender_id, body, sent_at, delivered_at, read_at
```

Document keys supply message identity; `conversation_id` must match the parent.
Valibot schemas live in `src/schemas/firestore-chat.schema.ts`. They reuse the
M5 message-body rule, bounded page size, safe Firestore IDs, ISO timestamps,
and the invariant that a read receipt implies a delivery receipt. Mapping
projects only public message fields; corrupt records return a safe
`INVALID_STORED_DATA` error without including message contents.

`src/types/firebase.ts` describes the small SDK surface used by the
adapter, following the F5/F6 pattern. Actual SDK clients and unit
fixtures both satisfy it without casts. Reference types are inferred from
`doc`; `NoInfer` prevents SDK overloads for reads from widening that type.
The chat surface is re-exported from the adapter and from the public types
barrel, like the Spark, decision, and social adapters.

## Atomic writes and receipts

Message creation reads the parent and existing message in one transaction.
The parent must exist and the sender must belong to it. A duplicate message
does not replace content or advance activity. A new message and any increase
to `last_message_at` commit together; an older message never moves activity
backward. Any transaction failure leaves no new message or partial activity.

Receipt transactions verify recipient membership from the stored parent,
read all requested documents before queuing writes, deduplicate IDs, ignore
missing or sender-owned messages, and apply the existing domain receipt rules.
The first committed delivery/read timestamp is preserved on retries. Read
implicitly records delivery when no delivery timestamp exists. Concurrent
receipts cannot overwrite an already committed timestamp or lose read state.

Authorization against active friendship and bidirectional block state remains
in the existing M5 service on every HTTP operation. Repositories are server-only
adapters, not public authorization endpoints. The emulator HTTP tests verify
membership refusal, sender receipt refusal, blocked list/read/send/receipts,
and filtering/refusal after friendship removal.

## Cursor and index

The query stays within one conversation's message collection and uses:

```text
where conversation_id == conversationId
order by sent_at descending, documentId descending
startAfter(cursor.sentAt, cursor.messageId)
limit(pageSize + 1)
```

Both cursor values are required for stable equal-timestamp page boundaries.
The opaque cursor reuses M5 encoding. It does not require the boundary document
to still exist. Newer inserts do not shift the older page after the cursor.

`firestore.indexes.json` declares a collection-scoped `messages` composite index
on `conversation_id ASCENDING`, `sent_at DESCENDING`, and `__name__ DESCENDING`.
Unit tests assert the index matches the query; SDK emulator tests exercise the
actual query and cursor. The emulator does not prove index enforcement or
deployment on staging. F10 owns deploying indexes and checking readiness.

## Handoff and stopping point

Carliouz owns the remaining server integration:

1. Select `createFirestoreMessageRepository(db)` together with the existing
   conversation, friendship, block, user, and profile adapters in composition.
2. Rerun M5 pagination, refusal, and receipt flows against the selected runtime.
   The current tests inject these adapters; default startup is still in-memory.
3. Publish a batch block-check port and update `ChatService.listConversations`
   if closing P-30. Its current per-conversation `blocks.isBlocked` calls cannot
   be eliminated inside the message adapter. Firestore does not join the
   conversations and blocks collections. This optimization remains open.
4. The M5 service still calls `conversations.touchLastMessage` after
   `messages.create`. The F7 adapter already advances `last_message_at` in the
   message transaction, so that second transaction is a no-op; composition may
   drop it later without changing behavior.

F8 requires the M6 room and M8 call ports/contracts, which are not yet merged
at this base. F7 adds no public API hosting, media behavior, production writes,
rules grants, live credentials, or deployment. F9 rules and F10 staging gates
remain separate. The unrelated unfinished F6 merge in the user's original
checkout was preserved; this branch uses an isolated worktree.

Evidence: `docs/verification/firebase-chat-f7.md`.

## Documentation consulted

Context7 `/googleapis/nodejs-firestore`, used for Firebase Admin SDK `14.6.0`
and its Firestore dependency `9.4.1`: `Transaction.get/getAll`, read-before-write
semantics, `Query.orderBy`, `FieldPath.documentId`, and value `startAfter`.

- [SDK query reference](https://github.com/googleapis/nodejs-firestore/blob/main/_autodocs/api-reference/query.md)
- [SDK transaction reference](https://github.com/googleapis/nodejs-firestore/blob/main/_autodocs/api-reference/transaction.md)
- [Firebase index definition](https://firebase.google.com/docs/reference/firestore/indexes)
- [Index ordering and document name](https://firebase.google.com/docs/firestore/query-data/index-overview)
