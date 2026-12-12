import * as v from "valibot";
import type { UserRecord } from "../../src/types/domain.js";
import type { RealtimeTransport } from "../../src/types/realtime.js";

const ParsedFrameSchema = v.looseObject({
  v: v.number(),
  type: v.string(),
});

export type ParsedFrame = v.InferOutput<typeof ParsedFrameSchema>;

export type MockTransport = RealtimeTransport & {
  sent: ParsedFrame[];
  closedWith: { code: number | undefined; reason: string | undefined } | null;
  failOnSend: boolean;
};

export function createMockTransport(failOnSend = false): MockTransport {
  const sent: ParsedFrame[] = [];

  const transport: MockTransport = {
    sent,
    closedWith: null,
    failOnSend,
    send(payload: string) {
      if (transport.failOnSend) {
        throw new Error("socket write failed");
      }

      const parsed = v.parse(ParsedFrameSchema, JSON.parse(payload));
      sent.push(parsed);
    },
    close(code?: number, reason?: string) {
      transport.closedWith = { code, reason };
    },
  };

  return transport;
}

export function makeUser(
  id: string,
  overrides: { birthDate?: string | null; isSuspended?: boolean } = {},
): UserRecord {
  return {
    id,
    email: `${id}@example.com`,
    phoneNumber: null,
    signInProvider: "password",
    displayName: `User ${id}`,
    birthDate: overrides.birthDate === undefined ? "1998-05-10" : overrides.birthDate,
    isSuspended: overrides.isSuspended ?? false,
    createdAt: "2026-06-01T09:00:00.000Z",
    updatedAt: "2026-06-01T09:00:00.000Z",
  };
}
