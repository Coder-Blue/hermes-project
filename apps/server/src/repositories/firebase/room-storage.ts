import { isActiveRoomParticipant, resolveRoomStateForParticipantCount } from "../../domain/room.js";
import { appError } from "../../lib/app-error.js";
import type { RoomParticipantRecord } from "../../types/domain.js";
import type {
  RoomFirestoreClient,
  RoomFirestoreDocRefLike,
  RoomFirestoreQueryLike,
  RoomFirestoreTransaction,
} from "../../types/firebase-room.js";
import type { RoomWithParticipants } from "../../types/repositories.js";
import {
  decodeRoom,
  decodeRoomParticipant,
  encodeRoom,
  encodeRoomParticipant,
} from "./room-documents.js";

export function sortRoomParticipants(participants: readonly RoomParticipantRecord[]) {
  return participants.toSorted(
    (a, b) => a.joinedAt.localeCompare(b.joinedAt) || a.userId.localeCompare(b.userId),
  );
}

export function roomMembershipPath(userId: string, roomId: string): string {
  return `room_memberships/${userId}/rooms/${roomId}`;
}

export async function readFirestoreRoom<
  TRef extends RoomFirestoreDocRefLike,
  TQuery extends RoomFirestoreQueryLike,
>(
  db: RoomFirestoreClient<TRef, TQuery>,
  transaction: RoomFirestoreTransaction<TRef, TQuery>,
  roomId: string,
): Promise<RoomWithParticipants | null> {
  const room = decodeRoom(await transaction.get(db.doc(`rooms/${roomId}`)));

  if (room === null) {
    return null;
  }

  const snapshot = await transaction.get(db.collection(`rooms/${roomId}/participants`));

  const participants = snapshot.docs.flatMap((doc) => {
    const participant = decodeRoomParticipant(roomId, doc);

    return participant === null ? [] : [participant];
  });

  const active = participants.filter(isActiveRoomParticipant);
  const owners = active.filter((participant) => participant.role === "owner");

  const invalidLiveRoom =
    room.state !== "ended" &&
    (active.length === 0 ||
      active.length > room.maxParticipants ||
      owners.length !== 1 ||
      owners[0]?.userId !== room.ownerId ||
      resolveRoomStateForParticipantCount(room.state, active.length) !== room.state);

  if (invalidLiveRoom || (room.state === "ended" && active.length !== 0)) {
    throw appError(503, "INVALID_STORED_DATA", "Trạng thái phòng không hợp lệ.");
  }

  return { room, participants: sortRoomParticipants(participants) };
}

export function writeFirestoreRoom<
  TRef extends RoomFirestoreDocRefLike,
  TQuery extends RoomFirestoreQueryLike,
>(
  db: RoomFirestoreClient<TRef, TQuery>,
  transaction: RoomFirestoreTransaction<TRef, TQuery>,
  entry: RoomWithParticipants,
  previous?: RoomWithParticipants,
): void {
  transaction.set(db.doc(`rooms/${entry.room.id}`), encodeRoom(entry.room));

  for (const participant of entry.participants) {
    const old = previous?.participants.find((item) => item.userId === participant.userId);

    if (
      old !== undefined &&
      old.role === participant.role &&
      old.joinedAt === participant.joinedAt &&
      old.leftAt === participant.leftAt &&
      old.leaveReason === participant.leaveReason
    ) {
      continue;
    }

    transaction.set(
      db.doc(`rooms/${entry.room.id}/participants/${participant.userId}`),
      encodeRoomParticipant(participant),
    );
    const pointer = db.doc(roomMembershipPath(participant.userId, entry.room.id));

    if (entry.room.state !== "ended" && isActiveRoomParticipant(participant)) {
      transaction.set(pointer, { room_id: entry.room.id });
    } else {
      transaction.delete(pointer);
    }
  }
}
