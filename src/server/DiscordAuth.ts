/**
 * Discord sign-in served by the game server itself (the fork has no access to
 * the closed API's auth).
 *
 * The player's identity is a persistentID derived from their Discord id
 * (HMAC with the app secret, shaped as a UUID), so the same Discord account
 * is the same player on every device. The dev token path (GAME_ENV=dev:
 * a bare persistentID as play token) carries it into games unchanged.
 *
 *   GET  /auth/discord/login     -> Discord's consent page
 *   GET  /auth/discord/callback  -> back here; redirects to /?discord=<code>
 *   POST /auth/discord/session   {code} -> the signed-in player, once
 *   GET|PUT /auth/discord/progress -> the player's story progress, kept in
 *     DATA_DIR (a Railway volume) so it follows them across devices
 */

import crypto from "crypto";
import type express from "express";
import fs from "fs/promises";
import path from "path";
import { logger } from "./Logger";
import { ServerEnv } from "./ServerEnv";

const log = logger.child({ comp: "discord" });

const STATE_COOKIE = "discord_oauth_state";
// How long the one-time code handed to the page stays redeemable.
const CODE_TTL_MS = 2 * 60 * 1000;
// A campaign's progress is a few kilobytes.
const MAX_PROGRESS_BYTES = 64 * 1024;

export interface DiscordSession {
  persistentId: string;
  discordId: string;
  username: string;
  avatarUrl: string | null;
}

const pending = new Map<string, { session: DiscordSession; expires: number }>();

/** A UUID (v4-shaped) only this server can derive from a Discord id. */
export function discordPersistentId(discordId: string, secret: string): string {
  const b = crypto
    .createHmac("sha256", secret)
    .update(`discord:${discordId}`)
    .digest()
    .subarray(0, 16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function readCookie(req: express.Request, name: string): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

// Behind the container's nginx every request looks like plain http (it sets
// X-Forwarded-Proto to its own scheme), so anything but a local dev host is
// taken to be served over https, as the redirect registered on Discord is.
function isLocal(req: express.Request): boolean {
  return /^(localhost|127\.0\.0\.1)(:|$)/.test(req.get("host") ?? "");
}

function redirectUri(req: express.Request): string {
  return (
    ServerEnv.discordRedirectUri() ??
    `${isLocal(req) ? "http" : "https"}://${req.get("host")}/auth/discord/callback`
  );
}

/**
 * The Discord account a progress request is for, once its play identity is
 * checked: only the player signed in as that account holds it.
 */
function progressOwner(req: express.Request): string | null {
  const secret = ServerEnv.discordClientSecret();
  const discordId = req.get("x-discord-id") ?? "";
  const auth = req.get("authorization") ?? "";
  if (secret === undefined || !/^\d{5,25}$/.test(discordId)) return null;
  const expected = discordPersistentId(discordId, secret);
  const given = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (
    given.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  ) {
    return null;
  }
  return discordId;
}

function progressFile(discordId: string): string {
  return path.join(ServerEnv.dataDir(), "story", `${discordId}.json`);
}

function sweep() {
  const now = Date.now();
  for (const [code, p] of pending) if (p.expires < now) pending.delete(code);
}

export function registerDiscordAuth(app: express.Express): void {
  app.get("/auth/discord/login", (req, res) => {
    const clientId = ServerEnv.discordClientId();
    if (clientId === undefined) {
      res.status(503).send("Discord sign-in is not configured");
      return;
    }
    const state = crypto.randomBytes(16).toString("hex");
    res.cookie(STATE_COOKIE, state, {
      httpOnly: true,
      secure: !isLocal(req),
      sameSite: "lax",
      maxAge: 10 * 60 * 1000,
      path: "/auth/discord",
    });
    const url = new URL("https://discord.com/oauth2/authorize");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "identify");
    url.searchParams.set("redirect_uri", redirectUri(req));
    url.searchParams.set("state", state);
    res.redirect(url.toString());
  });

  app.get("/auth/discord/callback", async (req, res) => {
    const clientId = ServerEnv.discordClientId();
    const secret = ServerEnv.discordClientSecret();
    const code = typeof req.query.code === "string" ? req.query.code : null;
    const state = typeof req.query.state === "string" ? req.query.state : null;
    res.clearCookie(STATE_COOKIE, { path: "/auth/discord" });
    if (clientId === undefined || secret === undefined) {
      res.status(503).send("Discord sign-in is not configured");
      return;
    }
    // Cancelled on Discord's page, or a forged/expired round trip.
    if (
      code === null ||
      state === null ||
      state !== readCookie(req, STATE_COOKIE)
    ) {
      res.redirect("/?discord=cancelled");
      return;
    }
    try {
      const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: secret,
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri(req),
        }),
      });
      if (!tokenRes.ok) {
        throw new Error(`token exchange ${tokenRes.status}`);
      }
      const { access_token } = (await tokenRes.json()) as {
        access_token: string;
      };
      const meRes = await fetch("https://discord.com/api/users/@me", {
        headers: { Authorization: `Bearer ${access_token}` },
      });
      if (!meRes.ok) throw new Error(`users/@me ${meRes.status}`);
      const me = (await meRes.json()) as {
        id: string;
        username: string;
        global_name: string | null;
        avatar: string | null;
      };
      const session: DiscordSession = {
        persistentId: discordPersistentId(me.id, secret),
        discordId: me.id,
        username: me.global_name ?? me.username,
        avatarUrl:
          me.avatar === null
            ? null
            : `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128`,
      };
      sweep();
      const once = crypto.randomBytes(24).toString("base64url");
      pending.set(once, { session, expires: Date.now() + CODE_TTL_MS });
      res.redirect(`/?discord=${once}`);
    } catch (e) {
      log.warn(`Discord sign-in failed: ${String(e)}`);
      res.redirect("/?discord=error");
    }
  });

  app.post("/auth/discord/session", (req, res) => {
    const code = (req.body as { code?: unknown } | undefined)?.code;
    const p = typeof code === "string" ? pending.get(code) : undefined;
    if (p === undefined || p.expires < Date.now()) {
      res.status(404).json({ error: "unknown or expired code" });
      return;
    }
    pending.delete(code as string);
    res.json(p.session);
  });

  app.get("/auth/discord/progress", async (req, res) => {
    const owner = progressOwner(req);
    if (owner === null) {
      res.status(401).json({ error: "not signed in" });
      return;
    }
    try {
      res.type("json").send(await fs.readFile(progressFile(owner), "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") {
        res.status(404).json({ error: "no progress yet" });
      } else {
        log.warn(`Story progress read failed: ${String(e)}`);
        res.status(500).json({ error: "read failed" });
      }
    }
  });

  app.put("/auth/discord/progress", async (req, res) => {
    const owner = progressOwner(req);
    if (owner === null) {
      res.status(401).json({ error: "not signed in" });
      return;
    }
    const body: unknown = req.body;
    const json = JSON.stringify(body);
    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      json.length > MAX_PROGRESS_BYTES
    ) {
      res.status(400).json({ error: "bad progress" });
      return;
    }
    try {
      const file = progressFile(owner);
      await fs.mkdir(path.dirname(file), { recursive: true });
      // Written whole then renamed, so a crash never leaves half a file.
      await fs.writeFile(`${file}.tmp`, json);
      await fs.rename(`${file}.tmp`, file);
      res.status(204).end();
    } catch (e) {
      log.warn(`Story progress write failed: ${String(e)}`);
      res.status(500).json({ error: "write failed" });
    }
  });
}
