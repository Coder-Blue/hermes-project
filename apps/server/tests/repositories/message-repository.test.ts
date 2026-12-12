import { createInMemoryMessageRepository } from "../../src/repositories/message-repository.js";
import { runMessageRepositoryContractTests } from "./message-repository.contract.js";

runMessageRepositoryContractTests("in-memory MessageRepository", () =>
  createInMemoryMessageRepository(),
);
