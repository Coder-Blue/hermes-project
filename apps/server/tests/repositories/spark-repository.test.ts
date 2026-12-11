import { createInMemorySparkRepository } from "../../src/repositories/spark-repository.js";
import { runSparkRepositoryContractTests } from "./spark-repository.contract.js";

runSparkRepositoryContractTests("InMemorySparkRepository", () => createInMemorySparkRepository());
