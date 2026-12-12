import type { CreateOptions, Room, RoomServiceClient } from "livekit-server-sdk";
import type { DomainEvent } from "./domain.js";
import type { SfuTokenIssuer } from "./services.js";

export type LiveKitConfig = {
  url: string;
  apiKey: string;
  apiSecret: string;
};

export type LiveKitRoomService = {
  createRoom(
    options: Pick<CreateOptions, "name" | "maxParticipants">,
  ): Promise<Pick<Room, "name" | "maxParticipants">>;
  removeParticipant: RoomServiceClient["removeParticipant"];
  deleteRoom: RoomServiceClient["deleteRoom"];
};

export type LiveKitController = SfuTokenIssuer & {
  handleDomainEvent(event: DomainEvent): Promise<void>;
};
