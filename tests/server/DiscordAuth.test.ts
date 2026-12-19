import { PersistentIdSchema } from "@openfront/shared/WireSchemas";
import { discordPersistentId } from "../../src/server/DiscordAuth";

describe("Discord sign-in identity", () => {
  test("a Discord account maps to a stable play identity", () => {
    const a = discordPersistentId("123456789012345678", "secret");
    expect(PersistentIdSchema.safeParse(a).success).toBe(true);
    expect(discordPersistentId("123456789012345678", "secret")).toBe(a);
  });

  test("other accounts, or another app secret, get other identities", () => {
    const a = discordPersistentId("123456789012345678", "secret");
    expect(discordPersistentId("223456789012345678", "secret")).not.toBe(a);
    expect(discordPersistentId("123456789012345678", "other")).not.toBe(a);
  });
});
