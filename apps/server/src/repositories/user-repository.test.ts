import { createInMemoryUserRepository } from "./user-repository.js";
import { runUserRepositoryContractTests } from "./user-repository.contract.js";

runUserRepositoryContractTests("InMemoryUserRepository", () => createInMemoryUserRepository());
