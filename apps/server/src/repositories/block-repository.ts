import type { BlockRecord } from "../domain/social.js";
import type { BlockCreateResult, BlockRepository } from "../types/repositories.js";

export type { BlockCreateResult, BlockRepository };

function makeBlockKey(blockerId: string, blockedId: string): string {
  return `${blockerId}->${blockedId}`;
}

function cloneBlock(record: BlockRecord): BlockRecord {
  return { ...record };
}

export function createInMemoryBlockRepository(
  initialBlocks: readonly BlockRecord[] = [],
): BlockRepository {
  const store = new Map<string, BlockRecord>(
    initialBlocks.map((item) => [makeBlockKey(item.blockerId, item.blockedId), cloneBlock(item)]),
  );

  return {
    async isBlocked(userA: string, userB: string): Promise<boolean> {
      return store.has(makeBlockKey(userA, userB)) || store.has(makeBlockKey(userB, userA));
    },

    async blockedPeerIds(userId: string, peerIds: readonly string[]): Promise<string[]> {
      const blocked: string[] = [];
      const seen = new Set<string>();

      for (const peerId of peerIds) {
        if (peerId === userId || seen.has(peerId)) {
          continue;
        }

        seen.add(peerId);

        if (store.has(makeBlockKey(userId, peerId)) || store.has(makeBlockKey(peerId, userId))) {
          blocked.push(peerId);
        }
      }

      return blocked;
    },

    async listBlockedByUser(blockerId: string): Promise<BlockRecord[]> {
      return [...store.values()]
        .filter((item) => item.blockerId === blockerId)
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(cloneBlock);
    },

    async block(record: BlockRecord): Promise<BlockCreateResult> {
      const key = makeBlockKey(record.blockerId, record.blockedId);
      const existing = store.get(key);

      if (existing !== undefined) {
        return { created: false, record: cloneBlock(existing) };
      }

      store.set(key, cloneBlock(record));

      return { created: true, record: cloneBlock(record) };
    },

    async unblock(blockerId: string, blockedId: string): Promise<boolean> {
      return store.delete(makeBlockKey(blockerId, blockedId));
    },
  };
}
