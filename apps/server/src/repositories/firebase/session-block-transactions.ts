import type { Firestore } from "firebase-admin/firestore";
import { isActiveCall } from "../../domain/call.js";
import { isActiveRoomParticipant } from "../../domain/room.js";
import type { DirectCallRecord } from "../../types/domain.js";
import type { AtomicSessionBlockOutcome } from "../../types/firebase-session.js";
import { decodeCall, decodeCallPointer, encodeCall } from "./call-documents.js";
import { withFirestoreBoundary } from "./firestore-boundary.js";
import {
  decodeRoomMembership,
  validateRoomTimestamp,
  validateRoomUserId,
} from "./room-documents.js";
import { readFirestoreRoom, writeFirestoreRoom } from "./room-storage.js";
import { planRoomLeave } from "./room-transitions.js";
import {
  decodeBlock,
  decodeFriendship,
  encodeBlock,
  encodeFriendship,
  makeBlockDocumentId,
  makeFriendshipDocumentId,
} from "./social-documents.js";

export type { AtomicSessionBlockOutcome } from "../../types/firebase-session.js";

export function createFirestoreSessionTransactions(db: Firestore) {
  return {
    async blockAndEvictSessions(params: {
      blockerId: string;
      blockedId: string;
      createdAt: string;
    }): Promise<AtomicSessionBlockOutcome> {
      const blockerId = validateRoomUserId(params.blockerId);
      const blockedId = validateRoomUserId(params.blockedId);
      const at = validateRoomTimestamp(params.createdAt);
      const blockRef = db.doc(`blocks/${makeBlockDocumentId(blockerId, blockedId)}`);
      const friendshipRef = db.doc(`friendships/${makeFriendshipDocumentId(blockerId, blockedId)}`);
      const pointerRefs = [blockerId, blockedId].map((id) => db.doc(`active_call_users/${id}`));
      const newBlock = { blockerId, blockedId, createdAt: at };
      const encodedBlock = encodeBlock(newBlock);

      return withFirestoreBoundary(() =>
        db.runTransaction(async (transaction): Promise<AtomicSessionBlockOutcome> => {
          const blockSnapshot = await transaction.get(blockRef);
          const friendshipSnapshot = await transaction.get(friendshipRef);

          const memberships = await transaction.get(
            db.collection(`room_memberships/${blockerId}/rooms`),
          );

          const pointerSnapshots = await transaction.getAll(...pointerRefs);
          const pointerIds = pointerSnapshots.map(decodeCallPointer);
          const callIds = [...new Set(pointerIds.filter((id) => id !== null))];

          const calls = await Promise.all(
            callIds.map(async (id) => decodeCall(await transaction.get(db.doc(`calls/${id}`)))),
          );

          const roomIds = [...new Set(memberships.docs.map(decodeRoomMembership))];

          const entries = await Promise.all(
            roomIds.map((id) => readFirestoreRoom(db, transaction, id)),
          );

          const existingBlock = decodeBlock(blockSnapshot);
          const friendship = decodeFriendship(friendshipSnapshot);

          const removedFriendship =
            friendship !== null && friendship.removedAt === null ? friendship : null;

          const evictedRooms: AtomicSessionBlockOutcome["evictedRooms"] = [];
          let endedCall: DirectCallRecord | null = null;

          const roomPlans = entries.flatMap((entry) => {
            if (
              entry === null ||
              !entry.participants.some(
                (participant) =>
                  participant.userId === blockerId && isActiveRoomParticipant(participant),
              )
            ) {
              return [];
            }

            const plan = planRoomLeave(entry, blockedId, at, "blocked");

            return plan.ok ? [{ previous: entry, plan }] : [];
          });

          for (const call of calls) {
            if (
              call !== null &&
              isActiveCall(call) &&
              ((call.callerId === blockerId && call.calleeId === blockedId) ||
                (call.callerId === blockedId && call.calleeId === blockerId))
            ) {
              endedCall = {
                ...call,
                state: "ended",
                endedAt: at,
                endedBy: blockerId,
                endReason: "blocked",
              };
              transaction.set(db.doc(`calls/${call.id}`), encodeCall(endedCall));

              for (const [index, id] of pointerIds.entries()) {
                const ref = pointerRefs[index];

                if (id === call.id && ref !== undefined) {
                  transaction.delete(ref);
                }
              }
            }
          }

          if (existingBlock === null) {
            transaction.set(blockRef, encodedBlock);
          }

          if (removedFriendship !== null) {
            transaction.set(
              friendshipRef,
              encodeFriendship({ ...removedFriendship, removedAt: at }),
            );
          }

          for (const { previous, plan } of roomPlans) {
            writeFirestoreRoom(db, transaction, plan, previous);
            evictedRooms.push(plan);
          }

          return {
            createdBlock: existingBlock === null,
            block: existingBlock ?? newBlock,
            removedFriendship,
            evictedRooms,
            endedCall,
          };
        }),
      );
    },
  };
}
