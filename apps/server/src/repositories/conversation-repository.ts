import type { ConversationRecord } from "../domain/social.js";

export type CreateConversationResult = {
  created: boolean;
  conversation: ConversationRecord;
};

export type ConversationRepository = {
  findById(id: string): Promise<ConversationRecord | null>;
  findByFriendshipId(friendshipId: string): Promise<ConversationRecord | null>;
  listByUserId(userId: string): Promise<ConversationRecord[]>;
  createIfAbsent(conversation: ConversationRecord): Promise<CreateConversationResult>;
};

function cloneConversation(record: ConversationRecord): ConversationRecord {
  return { ...record };
}

export function createInMemoryConversationRepository(
  initialConversations: readonly ConversationRecord[] = [],
): ConversationRepository {
  const store = new Map<string, ConversationRecord>(
    initialConversations.map((item) => [item.id, cloneConversation(item)]),
  );

  return {
    async findById(id: string): Promise<ConversationRecord | null> {
      const found = store.get(id);

      return found === undefined ? null : cloneConversation(found);
    },

    async findByFriendshipId(friendshipId: string): Promise<ConversationRecord | null> {
      for (const item of store.values()) {
        if (item.friendshipId === friendshipId) {
          return cloneConversation(item);
        }
      }

      return null;
    },

    async listByUserId(userId: string): Promise<ConversationRecord[]> {
      return [...store.values()]
        .filter((item) => item.userLow === userId || item.userHigh === userId)
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(cloneConversation);
    },

    async createIfAbsent(conversation: ConversationRecord): Promise<CreateConversationResult> {
      for (const item of store.values()) {
        if (item.id === conversation.id || item.friendshipId === conversation.friendshipId) {
          return { created: false, conversation: cloneConversation(item) };
        }
      }

      store.set(conversation.id, cloneConversation(conversation));

      return { created: true, conversation: cloneConversation(conversation) };
    },
  };
}
