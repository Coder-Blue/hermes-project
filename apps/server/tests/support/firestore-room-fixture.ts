import type {
  RoomFirestoreClient,
  RoomFirestoreTransaction,
} from "../../src/types/firebase-room.js";
import type { RoomFirestoreWrite } from "../../src/types/firebase-room.js";
import type { FirestoreRoomParticipantDocument } from "../../src/schemas/firestore-room.schema.js";
import type { FirestoreBlockDocument } from "../../src/schemas/firestore-social.schema.js";

type Ref = { kind: "document"; id: string; path: string };

type Stored =
  | RoomFirestoreWrite
  | FirestoreBlockDocument
  | Partial<FirestoreRoomParticipantDocument>
  | { private_provider_error: string };

type Snapshot = { id: string; exists: boolean; data(): Stored | undefined };

type Query = { kind: "query"; path: string; get(): Promise<{ docs: Snapshot[] }> };

export function roomFirestoreFixture() {
  const docs = new Map<string, Stored>();
  const reads: string[] = [];

  const snapshot = (path: string): Snapshot => ({
    id: path.split("/").at(-1) ?? "",
    exists: docs.has(path),
    data: () => docs.get(path),
  });

  function querySnapshot(path: string) {
    const depth = path.split("/").length + 1;

    return {
      docs: [...docs.keys()].flatMap((key) =>
        key.startsWith(`${path}/`) && key.split("/").length === depth ? [snapshot(key)] : [],
      ),
    };
  }

  const client: RoomFirestoreClient<Ref, Query> = {
    doc(path) {
      return { kind: "document", path, id: path.split("/").at(-1) ?? "" };
    },
    collection(path) {
      return {
        kind: "query",
        path,
        async get() {
          reads.push(path);

          return querySnapshot(path);
        },
      };
    },
    async runTransaction(operation) {
      const writes: Array<() => void> = [];
      async function get(target: Ref): Promise<Snapshot>;
      async function get(target: Query): Promise<{ docs: Snapshot[] }>;
      async function get(target: Ref | Query) {
        if (writes.length !== 0) {
          throw new Error("Reads must precede writes");
        }

        reads.push(target.path);

        return target.kind === "document" ? snapshot(target.path) : querySnapshot(target.path);
      }

      const transaction: RoomFirestoreTransaction<Ref, Query> = {
        get,
        set(reference, data) {
          writes.push(() => {
            docs.set(reference.path, data);
          });
        },
        delete(reference) {
          writes.push(() => {
            docs.delete(reference.path);
          });
        },
      };

      const result = await operation(transaction);

      for (const write of writes) {
        write();
      }

      return result;
    },
  };

  return { client, docs, reads };
}
