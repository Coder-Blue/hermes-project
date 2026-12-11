import { createInMemoryDecisionRepository } from "../../src/repositories/decision-repository.js";
import { runDecisionRepositoryContractTests } from "./decision-repository.contract.js";

runDecisionRepositoryContractTests("InMemoryDecisionRepository", () =>
  createInMemoryDecisionRepository(),
);
