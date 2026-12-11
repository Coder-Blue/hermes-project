import { createInMemoryQueueRepository } from "../../src/repositories/queue-repository.js";
import { runQueueRepositoryContractTests } from "./queue-repository.contract.js";

runQueueRepositoryContractTests("InMemoryQueueRepository", () => createInMemoryQueueRepository());
