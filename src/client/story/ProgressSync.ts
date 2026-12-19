/**
 * Story progress kept on the server for a Discord-signed-in player
 * (src/server/DiscordAuth.ts), so the campaign follows them across devices.
 * localStorage stays the working copy; this mirrors it.
 */

// DiscordSignIn.ts's and Auth.ts's own keys.
const SESSION_KEY = "discord_session";
const PERSISTENT_ID_KEY = "player_persistent_id";
const PUSH_DELAY_MS = 1000;

function credentials(): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const persistentId = localStorage.getItem(PERSISTENT_ID_KEY);
    if (raw === null || persistentId === null) return null;
    const { discordId } = JSON.parse(raw) as { discordId?: string };
    if (typeof discordId !== "string") return null;
    return {
      Authorization: `Bearer ${persistentId}`,
      "X-Discord-Id": discordId,
    };
  } catch {
    return null;
  }
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;
// Nothing is sent before this page has merged in the server's copy: a fresh
// device's near-empty progress must never replace it.
let synced = false;

export function markSynced(): void {
  synced = true;
}

/** Sends the progress to the server (debounced), when signed in. */
export function pushProgress(json: string): void {
  const headers = credentials();
  if (headers === null || !synced) return;
  if (pushTimer !== null) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void fetch("/auth/discord/progress", {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: json,
      keepalive: true,
    }).catch(() => {
      // Offline: the next save sends it again.
    });
  }, PUSH_DELAY_MS);
}

/**
 * The progress the server holds: null if it has none, undefined if it could
 * not be asked (not signed in, offline, server error), so that a failed read
 * never gets the server's copy overwritten.
 */
export async function pullProgress(): Promise<unknown> {
  const headers = credentials();
  if (headers === null) return undefined;
  try {
    const res = await fetch("/auth/discord/progress", { headers });
    if (res.status === 404) return null;
    if (!res.ok) return undefined;
    return (await res.json()) as unknown;
  } catch {
    return undefined;
  }
}
