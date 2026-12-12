import { createInMemoryRoomRepository } from "../../src/repositories/room-repository.js";
import { defineRoomRepositoryContractTests } from "./room-repository.contract.js";

defineRoomRepositoryContractTests("InMemoryRoomRepository", () => createInMemoryRoomRepository());
