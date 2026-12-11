import { createInMemoryProfileRepository } from "../../src/repositories/profile-repository.js";
import { runProfileRepositoryContractTests } from "./profile-repository.contract.js";

runProfileRepositoryContractTests("InMemoryProfileRepository", () =>
  createInMemoryProfileRepository(),
);
