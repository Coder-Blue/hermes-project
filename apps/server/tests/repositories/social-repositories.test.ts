import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryConversationRepository } from "../../src/repositories/conversation-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryReportRepository } from "../../src/repositories/report-repository.js";
import { runSocialRepositoriesContractTests } from "./social-repositories.contract.js";

runSocialRepositoriesContractTests("InMemorySocialRepositories", () => ({
  friendships: createInMemoryFriendshipRepository(),
  blocks: createInMemoryBlockRepository(),
  conversations: createInMemoryConversationRepository(),
  reports: createInMemoryReportRepository(),
}));
