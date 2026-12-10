export interface ConversationRecord {
  readonly id: string;
  readonly friendshipId: string;
  readonly userLow: string;
  readonly userHigh: string;
  readonly lastMessageAt: string | null;
  readonly createdAt: string;
}

export interface ChatMessageRecord {
  readonly id: string;
  readonly conversationId: string;
  readonly senderId: string;
  readonly body: string;
  readonly sentAt: string;
  readonly deliveredAt: string | null;
  readonly readAt: string | null;
}

/**
 * Checks whether a user belongs to the conversation.
 */
export function isConversationMember(conversation: ConversationRecord, userId: string): boolean {
  return conversation.userLow === userId || conversation.userHigh === userId;
}

/**
 * Returns the recipient user id for a conversation member.
 */
export function getConversationPeerId(
  conversation: ConversationRecord,
  userId: string,
): string | null {
  if (conversation.userLow === userId) {
    return conversation.userHigh;
  }

  if (conversation.userHigh === userId) {
    return conversation.userLow;
  }

  return null;
}
