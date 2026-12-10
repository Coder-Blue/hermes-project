import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  createDateSettingsRepository,
  type DateSettingsInput,
} from "../src/repositories/date-settings.js";
import { createProfileRepository } from "../src/repositories/profiles.js";
import { createDataFixture } from "./data-fixture.js";

let fixture: Awaited<ReturnType<typeof createDataFixture>>;

beforeAll(async () => {
  fixture = await createDataFixture();
});

afterAll(async () => {
  if (fixture) await fixture.close();
});

describe("private opt-in date data", () => {
  it("returns only explicitly matchable fields and keeps settings out of the basic profile", async () => {
    const [first, second] = await Promise.all([fixture.user(), fixture.user()]);
    const dates = createDateSettingsRepository(fixture.clients.firestore, fixture.now);

    const input: DateSettingsInput = {
      enabled: true,
      matchable_fields: ["interests"],
      values: { interests: ["Âm nhạc"] },
      preferences: {},
    };

    await dates.save(first, input, randomUUID());
    expect(await dates.forMatching(first, second)).toBeNull();
    await dates.save(second, input, randomUUID());
    expect((await dates.forMatching(first, second))?.second.values).toEqual({
      interests: ["Âm nhạc"],
    });
    const profiles = createProfileRepository(fixture.clients.firestore);
    await profiles.save(first, { display_name: "Tên", bio: "", languages: ["vi"], interests: [] });
    expect(await profiles.get(first)).not.toHaveProperty("preferences");
    const unsafe = { ...input, values: { ...input.values, gender: "private" } };
    await expect(dates.save(first, unsafe, randomUUID())).rejects.toMatchObject({
      code: "INPUT_INVALID",
    });
  });
});
