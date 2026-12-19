import express from "express";
import fs from "fs";
import type http from "http";
import os from "os";
import path from "path";
import {
  discordPersistentId,
  registerDiscordAuth,
} from "../../src/server/DiscordAuth";

describe("Discord players' story progress", () => {
  let server: http.Server;
  let base: string;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "overfront-"));
  const discordId = "123456789012345678";
  const auth = (id = discordId, secret = "secret") => ({
    Authorization: `Bearer ${discordPersistentId(id, secret)}`,
    "X-Discord-Id": id,
  });

  beforeAll(async () => {
    process.env.DISCORD_CLIENT_SECRET = "secret";
    process.env.DATA_DIR = dir;
    const app = express();
    app.use(express.json());
    registerDiscordAuth(app);
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const { port } = server.address() as { port: number };
    base = `http://127.0.0.1:${port}/auth/discord/progress`;
  });

  afterAll(() => {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
    delete process.env.DISCORD_CLIENT_SECRET;
    delete process.env.DATA_DIR;
  });

  test("is kept for the account and read back", async () => {
    expect((await fetch(base, { headers: auth() })).status).toBe(404);
    const put = await fetch(base, {
      method: "PUT",
      headers: { ...auth(), "Content-Type": "application/json" },
      body: JSON.stringify({ xp: 150, medals: ["squad-hold"] }),
    });
    expect(put.status).toBe(204);
    const got = await fetch(base, { headers: auth() });
    expect(got.status).toBe(200);
    expect(await got.json()).toEqual({ xp: 150, medals: ["squad-hold"] });
  });

  test("is refused without the account's play identity", async () => {
    // Another secret derives another identity: not this account's.
    expect((await fetch(base, { headers: auth(discordId, "x") })).status).toBe(
      401,
    );
    expect((await fetch(base)).status).toBe(401);
    const put = await fetch(base, {
      method: "PUT",
      headers: { ...auth(discordId, "x"), "Content-Type": "application/json" },
      body: JSON.stringify({ xp: 0 }),
    });
    expect(put.status).toBe(401);
  });
});
