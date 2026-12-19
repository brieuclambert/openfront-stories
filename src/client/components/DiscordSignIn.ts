/**
 * Discord sign-in on the homepage (the server's own, src/server/DiscordAuth.ts).
 *
 * Signing in stores the persistentID the server derived from the Discord
 * account as this browser's play identity, and the Discord name as the
 * username, so the same account is the same player on every device. Signing
 * out goes back to a fresh anonymous identity. A signed-in player's story
 * progress is merged with the server's copy on every load.
 */

import { html, LitElement, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import { resetProgress, syncProgress } from "../story/StoryProgress";

const SESSION_KEY = "discord_session";
// Auth.ts's and UsernameInput.ts's own keys.
const PERSISTENT_ID_KEY = "player_persistent_id";
const USERNAME_KEY = "username";

interface StoredSession {
  discordId: string;
  username: string;
  avatarUrl: string | null;
}

export function discordSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw === null ? null : (JSON.parse(raw) as StoredSession);
  } catch {
    return null;
  }
}

/** Back from Discord (`?discord=<code>`): redeems the code, then reloads. */
async function consumeRedirect(): Promise<string | null> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("discord");
  if (code === null) return null;
  params.delete("discord");
  const clean =
    window.location.pathname +
    (params.size > 0 ? `?${params}` : "") +
    window.location.hash;
  history.replaceState(null, "", clean);
  if (code === "cancelled") return null;
  if (code === "error") return "La connexion Discord a échoué.";
  try {
    const res = await fetch("/auth/discord/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    if (!res.ok) return "La connexion Discord a expiré, réessaie.";
    const s = (await res.json()) as StoredSession & { persistentId: string };
    localStorage.setItem(PERSISTENT_ID_KEY, s.persistentId);
    localStorage.setItem(USERNAME_KEY, s.username.slice(0, 27));
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        discordId: s.discordId,
        username: s.username,
        avatarUrl: s.avatarUrl,
      }),
    );
    // The campaign picks up where this account left it on another device.
    await syncProgress();
    // The username field and the play identity read storage at load.
    window.location.reload();
    return null;
  } catch {
    return "La connexion Discord a échoué.";
  }
}

// Once per page, however many sign-in buttons the page has.
let redirectHandled: Promise<string | null> | null = null;
let progressSynced = false;

function onLoad(): Promise<string | null> {
  redirectHandled ??= consumeRedirect();
  if (!progressSynced && discordSession() !== null) {
    progressSynced = true;
    void syncProgress().then((changed) => {
      if (changed) {
        document.dispatchEvent(new CustomEvent("story-progress-synced"));
      }
    });
  }
  return redirectHandled;
}

@customElement("discord-sign-in")
export class DiscordSignIn extends LitElement {
  @state() private session: StoredSession | null = discordSession();
  @state() private error: string | null = null;

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    void onLoad().then((err) => (this.error = err));
  }

  private signOut() {
    localStorage.removeItem(SESSION_KEY);
    // A fresh anonymous identity (Auth.ts makes one when none is stored).
    localStorage.removeItem(PERSISTENT_ID_KEY);
    // The campaign is kept on the account: another account signing in here
    // must not inherit it.
    resetProgress();
    window.location.reload();
  }

  render() {
    const s = this.session;
    if (s !== null) {
      return html`<div class="flex items-center gap-2 pl-1 pr-2">
        ${
          s.avatarUrl !== null
            ? html`<img
                src=${s.avatarUrl}
                alt=""
                class="w-8 h-8 rounded-full ring-2 ring-[#5865F2]/60"
              />`
            : html`<div
                class="flex items-center justify-center w-8 h-8 text-xs font-bold text-white rounded-full bg-[#5865F2]"
              >
                ${s.username.slice(0, 2).toUpperCase()}
              </div>`
        }
        <button
          class="text-[11px] text-zinc-400 hover:text-zinc-200"
          title="Se déconnecter de Discord"
          @click=${() => this.signOut()}
        >
          Déconnexion
        </button>
      </div>`;
    }
    return html`<div class="flex flex-col items-end pr-1">
      <a
        href="/auth/discord/login"
        class="flex items-center gap-2 px-3 h-9 text-sm font-semibold text-white rounded-lg bg-[#5865F2] hover:bg-[#4752c4] whitespace-nowrap"
      >
        <svg
          viewBox="0 0 24 24"
          class="w-4 h-4 fill-current"
          aria-hidden="true"
        >
          <path
            d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.4 8 10.4s2.2 1.1 2.2 2.5-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.5 2.2-2.5 2.2 1.1 2.2 2.5-1 2.4-2.2 2.4Z"
          />
        </svg>
        <span class="hidden sm:inline">Connexion Discord</span>
        <span class="sm:hidden">Discord</span>
      </a>
      ${
        this.error !== null
          ? html`<div class="mt-1 text-[11px] text-red-400">${this.error}</div>`
          : nothing
      }
    </div>`;
  }
}
