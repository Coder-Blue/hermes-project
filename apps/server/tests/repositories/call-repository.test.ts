import { createInMemoryCallRepository } from "../../src/repositories/call-repository.js";
import { defineCallRepositoryContractTests } from "./call-repository.contract.js";

defineCallRepositoryContractTests("in-memory", () => createInMemoryCallRepository());
