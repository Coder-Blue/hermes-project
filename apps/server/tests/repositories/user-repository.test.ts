import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import { runUserRepositoryContractTests } from "./user-repository.contract.js";

runUserRepositoryContractTests("InMemoryUserRepository", () => createInMemoryUserRepository());
