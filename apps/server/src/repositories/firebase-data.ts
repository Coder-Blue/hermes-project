import { createAccountRepository } from "./accounts.js";
import { createAvatarRepository } from "./avatars.js";
import { createCallRepository } from "./calls.js";
import { createChatRepository } from "./chat.js";
import { type Clock } from "./data-core.js";
import { createDateSettingsRepository } from "./date-settings.js";
import { createAppAttestation } from "./firebase/attestation.js";
import { type FirebaseClients } from "./firebase/clients.js";
import { createMatchingHistoryRepository } from "./matching-history.js";
import { createModerationRepository } from "./moderation.js";
import { createProfileVisibilityRepository } from "./profile-visibility.js";
import { createProfileRepository } from "./profiles.js";
import { createRealtimeRepository } from "./realtime-data.js";
import { createReportRepository } from "./reports.js";
import { createRoomRepository } from "./rooms.js";
import { createSafetyRepository } from "./safety.js";
import { createSparkRepository } from "./sparks.js";

export function createFirebaseData(clients: FirebaseClients, clock: Clock) {
  return {
    accounts: createAccountRepository(clients.firestore, clients.auth, clock),
    appAttestation: createAppAttestation(clients.appCheck),
    profiles: createProfileRepository(clients.firestore),
    visibleProfiles: createProfileVisibilityRepository(clients.firestore, clock),
    dateSettings: createDateSettingsRepository(clients.firestore, clock),
    sparks: createSparkRepository(clients.firestore, clock),
    chat: createChatRepository(clients.firestore, clock),
    calls: createCallRepository(clients.firestore, clock),
    rooms: createRoomRepository(clients.firestore, clock),
    safety: createSafetyRepository(clients.firestore, clients.database, clock),
    reports: createReportRepository(clients.firestore, clock),
    moderation: createModerationRepository(
      clients.firestore,
      clients.database,
      clients.auth,
      clock,
    ),
    realtime: createRealtimeRepository(clients.firestore, clients.database, clock),
    matchingHistory: createMatchingHistoryRepository(clients.firestore, clock),
    avatars: createAvatarRepository(clients.firestore, clients.avatarBucket, clock),
  };
}
