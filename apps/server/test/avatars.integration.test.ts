import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import * as v from "valibot";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createAvatarRepository } from "../src/repositories/avatars.js";
import { createProfileRepository } from "../src/repositories/profiles.js";
import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;
let rules: RulesTestEnvironment;

beforeAll(async () => {
  fixture = await createDataFixture();
  rules = await initializeTestEnvironment({
    projectId: "demo-hermes",
    storage: { rules: await readFile(new URL("../storage.rules", import.meta.url), "utf8") },
  });
});

afterAll(async () => {
  if (fixture) await fixture.close();

  if (rules) await rules.cleanup();
});

describe("private avatar storage", () => {
  it("validates, sanitizes and stores an explicitly supplied image idempotently", async () => {
    const [actor, outsider] = await Promise.all([fixture.user(), fixture.user()]);
    const profiles = createProfileRepository(fixture.clients.firestore);
    await profiles.save(actor, { display_name: "Tên", bio: "", languages: ["vi"], interests: [] });

    const avatars = createAvatarRepository(
      fixture.clients.firestore,
      fixture.clients.avatarBucket,
      fixture.now,
    );

    const image = await sharp({
      create: { width: 2, height: 2, channels: 3, background: "#112233" },
    })
      .png()
      .toBuffer();

    const requestId = randomUUID();
    const uploaded = await avatars.upload(actor, image, "image/png", requestId);
    expect((await avatars.upload(actor, image, "image/png", requestId)).replayed).toBe(true);
    expect((await avatars.read(actor, actor)).contentType).toBe("image/png");
    await expect(avatars.read(outsider, actor)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(uploaded.id).toBeTruthy();

    const objectKey = v.parse(
      v.string(),
      (await fixture.clients.firestore.doc(`profiles/${actor}`).get()).get("avatar_key"),
    );

    await assertFails(
      rules
        .unauthenticatedContext()
        .storage("gs://demo-hermes.firebasestorage.app")
        .ref(objectKey)
        .getDownloadURL(),
    );
    await assertFails(
      Promise.resolve(
        rules
          .authenticatedContext(actor)
          .storage("gs://demo-hermes.firebasestorage.app")
          .ref(objectKey)
          .put(image),
      ),
    );
    await expect(
      avatars.upload(actor, Buffer.from("not-an-image"), "image/png", randomUUID()),
    ).rejects.toMatchObject({ code: "UPLOAD_INVALID" });
    await expect(
      avatars.upload(actor, Buffer.alloc(2_097_153), "image/png", randomUUID()),
    ).rejects.toMatchObject({ code: "UPLOAD_INVALID" });
  });
});
