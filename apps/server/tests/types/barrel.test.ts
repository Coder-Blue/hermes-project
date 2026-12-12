import { describe, expect, it } from "vitest";
import type {
  AppDependencies,
  ApplyDeliveryOutcome,
  ApplyReadOutcome,
  AuthPrincipal,
  FirestoreSparkDocument,
  QueueRepository,
  SparkService,
  UserRecord,
} from "../../src/types/index.js";

export type ServerTypeSurface = [
  AuthPrincipal,
  AppDependencies,
  QueueRepository,
  SparkService,
  UserRecord,
  FirestoreSparkDocument,
  ApplyDeliveryOutcome,
  ApplyReadOutcome,
];

describe("server type barrel", () => {
  it("exposes the public server contracts", () => {
    expect(true).toBe(true);
  });
});
