import { describe, expect, it } from "vitest";
import type {
  AppDependencies,
  ApplyDeliveryOutcome,
  ApplyReadOutcome,
  AtomicSessionBlockOutcome,
  AuthPrincipal,
  CallFirestoreClient,
  CallRepository,
  CallService,
  DirectCallRecord,
  FirestoreCallDocument,
  FirestoreMessageDocument,
  FirestoreRoomDocument,
  FirestoreSparkDocument,
  MessageFirestoreClient,
  QueueRepository,
  RealtimeHub,
  RealtimeServerRuntime,
  RegisterConnectionResult,
  RoomDetails,
  RoomFirestoreClient,
  RoomRepository,
  RoomService,
  SfuTokenGrant,
  SfuTokenIssuer,
  SparkService,
  UserRecord,
} from "../../src/types/index.js";

export type ServerTypeSurface = [
  AuthPrincipal,
  AppDependencies,
  QueueRepository,
  RoomDetails,
  RoomRepository,
  RoomService,
  CallRepository,
  CallService,
  DirectCallRecord,
  SfuTokenGrant,
  SfuTokenIssuer,
  SparkService,
  UserRecord,
  FirestoreSparkDocument,
  FirestoreMessageDocument,
  FirestoreRoomDocument,
  FirestoreCallDocument,
  MessageFirestoreClient,
  RoomFirestoreClient,
  CallFirestoreClient,
  AtomicSessionBlockOutcome,
  ApplyDeliveryOutcome,
  ApplyReadOutcome,
  RealtimeHub,
  RealtimeServerRuntime,
  RegisterConnectionResult,
];

describe("server type barrel", () => {
  it("exposes the public server contracts", () => {
    expect(true).toBe(true);
  });
});
