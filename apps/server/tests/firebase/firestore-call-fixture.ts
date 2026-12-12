import { vi } from "vitest";
import type {
  FirestoreActiveCallPointer,
  FirestoreCallDocument,
} from "../../src/schemas/firestore-call.schema.js";
import type { CallFirestoreClient, CallFirestoreQueryLike } from "../../src/types/firebase-call.js";
import type { FirestoreBlockDocument } from "../../src/schemas/firestore-social.schema.js";

type Ref = { path: string; id: string };

type Stored = FirestoreCallDocument | FirestoreActiveCallPointer | FirestoreBlockDocument;

const ref = (path: string): Ref => ({ path, id: path.split("/").at(-1) ?? "" });

export function createCallFirestoreFixture() {
  const docs = new Map<string, Stored>();
  let queue = Promise.resolve();
  let rejectCommit = false;

  const snapshot = (reference: Ref) => {
    const stored = docs.get(reference.path);

    return { id: reference.id, exists: stored !== undefined, data: () => stored };
  };

  const client: CallFirestoreClient<Ref> = {
    doc: ref,
    collection: vi.fn((path: string) => {
      const filters: Array<{ field: string; operator: "==" | "<="; value: string }> = [];

      const query: CallFirestoreQueryLike = {
        where(field, operator, value) {
          filters.push({ field, operator, value });

          return query;
        },
        orderBy: vi.fn(() => query),
        async get() {
          const found = [...docs.entries()].filter(([key, data]) => {
            if (!key.startsWith(`${path}/`) || !("state" in data)) {
              return false;
            }

            return filters.every((filter) => {
              const value = filter.field === "state" ? data.state : data.ring_deadline_at;

              return filter.operator === "==" ? value === filter.value : value <= filter.value;
            });
          });

          return { docs: found.map(([key]) => snapshot(ref(key))) };
        },
      };

      return query;
    }),
    async getAll(...refs) {
      return refs.map(snapshot);
    },
    async runTransaction(operation) {
      const execute = async () => {
        const writes: Array<() => void> = [];

        const read = (reference: Ref) => {
          if (writes.length !== 0) {
            throw new Error("Read after write");
          }

          return snapshot(reference);
        };

        const result = await operation({
          async get(reference) {
            return read(reference);
          },
          async getAll(...refs) {
            return refs.map(read);
          },
          set(reference, data) {
            writes.push(() => {
              docs.set(reference.path, { ...data });
            });
          },
          delete(reference) {
            writes.push(() => {
              docs.delete(reference.path);
            });
          },
        });

        if (rejectCommit) {
          rejectCommit = false;
          throw new Error("private-provider-failure");
        }

        for (const write of writes) {
          write();
        }

        return result;
      };

      const result = queue.then(execute, execute);
      queue = result.then(
        () => {},
        () => {},
      );

      return result;
    },
  };

  return {
    client,
    docs,
    failNextCommit() {
      rejectCommit = true;
    },
  };
}
