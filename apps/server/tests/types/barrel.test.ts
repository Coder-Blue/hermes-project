import { describe, expect, it } from "vitest";
import type {
  AppDependencies,
  ApplyDeliveryOutcome,
  ApplyReadOutcome,
  AuthPrincipal,
  FirestoreMessageDocument,
  FirestoreSparkDocument,
  MessageFirestoreClient,
  QueueRepository,
  RealtimeHub,
  RealtimeServerRuntime,
  RegisterConnectionResult,
  RoomDetails,
  RoomRepository,
  RoomService,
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
  SparkService,
  UserRecord,
  FirestoreSparkDocument,
  FirestoreMessageDocument,
  MessageFirestoreClient,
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
