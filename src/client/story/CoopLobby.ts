/**
 * The co-op squad room: the host of a story mission played by two creates a
 * private lobby with the mission's config, shares its link, and starts once
 * their partner is in. No roles: who does what is settled by voice.
 *
 * Loaded on demand by Main (`start-coop`). The partner joins through the
 * link like any private lobby, and gets the mission from the game config
 * (GameConfig.story.missionId).
 */

import { GameType } from "@openfront/engine-api/game/GameTypes";
import type { Difficulty } from "@openfront/engine-api/game/GameTypes";
import type { EventBus } from "@openfront/shared/EventBus";
import { type ClientInfo, LobbyInfoEvent } from "@openfront/shared/WireSchemas";
import { html, LitElement, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import { createLobby } from "../Api";
import { ClientEnv } from "../ClientEnv";
import { DIFFICULTY_LABEL, type StoryMission } from "./Campaigns";
import { storyGameConfig } from "./StoryGameConfig";
import { setActiveMission } from "./StoryProgress";

@customElement("coop-lobby")
export class CoopLobby extends LitElement {
  @state() private open = false;
  @state() private mission: StoryMission | null = null;
  @state() private difficulty: Difficulty | null = null;
  @state() private lobbyId: string | null = null;
  @state() private link = "";
  @state() private copied = false;
  @state() private error: string | null = null;
  @state() private clients: ClientInfo[] = [];
  @state() private myClientID = "";
  @state() private starting = false;
  private eventBus: EventBus | null = null;

  createRenderRoot() {
    return this;
  }

  private readonly onLobbyInfo = (e: LobbyInfoEvent) => {
    if (e.lobby.gameID !== this.lobbyId) return;
    this.clients = (e.lobby.clients ?? []).filter((c) => !c.spectator);
    this.myClientID = e.myClientID;
  };

  private readonly onGameStarting = () => this.hide();

  async show(mission: StoryMission, difficulty: Difficulty, bus: EventBus) {
    this.mission = mission;
    this.difficulty = difficulty;
    this.lobbyId = null;
    this.link = "";
    this.copied = false;
    this.error = null;
    this.clients = [];
    this.starting = false;
    this.open = true;
    if (this.eventBus !== bus) {
      this.eventBus?.off(LobbyInfoEvent, this.onLobbyInfo);
      this.eventBus = bus;
      bus.on(LobbyInfoEvent, this.onLobbyInfo);
    }
    document.addEventListener("game-starting", this.onGameStarting);
    // The host's own mission panel reads it like a solo mission's.
    setActiveMission(mission.id, difficulty);
    try {
      const { lobby, creatorToken } = await createLobby(
        storyGameConfig(mission, difficulty, GameType.Private),
      );
      this.lobbyId = lobby.gameID;
      this.link = `${ClientEnv.shareOrigin()}${ClientEnv.gamePath(lobby.gameID)}?lobby`;
      void this.copy();
      document.dispatchEvent(
        new CustomEvent("join-lobby", {
          detail: { gameID: lobby.gameID, source: "host", creatorToken },
        }),
      );
    } catch (e) {
      console.error("co-op lobby creation failed", e);
      this.error = "Impossible de créer la partie. Réessaie dans un instant.";
    }
  }

  private hide() {
    this.open = false;
    document.removeEventListener("game-starting", this.onGameStarting);
  }

  private leave() {
    if (this.lobbyId !== null) {
      document.dispatchEvent(
        new CustomEvent("leave-lobby", { detail: { lobby: this.lobbyId } }),
      );
    }
    this.hide();
    const missionId = this.mission?.id;
    document.dispatchEvent(
      new CustomEvent("open-story-mode", { detail: missionId }),
    );
  }

  private async copy() {
    if (this.link === "") return;
    try {
      await navigator.clipboard.writeText(this.link);
      this.copied = true;
      setTimeout(() => (this.copied = false), 2000);
    } catch {
      // No clipboard (insecure origin, denied): the link is shown to copy.
    }
  }

  private start() {
    if (this.starting) return;
    this.starting = true;
    document.dispatchEvent(new CustomEvent("toggle_game_start_timer"));
  }

  render() {
    if (!this.open || this.mission === null) return nothing;
    const m = this.mission;
    const seats = [0, 1].map((i) => this.clients[i] ?? null);
    const ready = this.clients.length >= 2;
    return html`
      <div
        class="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-zinc-950/85 backdrop-blur-md text-zinc-100"
      >
        <div
          class="w-full max-w-lg overflow-hidden border shadow-2xl rounded-2xl border-white/10 bg-zinc-900/70"
        >
          <div class="px-6 pt-6 pb-4 border-b border-white/5">
            <div
              class="text-[11px] font-semibold tracking-[0.25em] uppercase text-emerald-400"
            >
              Escouade · ${DIFFICULTY_LABEL[this.difficulty ?? m.difficulty]}
            </div>
            <h2 class="mt-1 text-2xl font-semibold tracking-tight">
              ${m.title}
            </h2>
            <div class="mt-1 text-sm text-zinc-400">
              ${m.date} · ${m.location}
            </div>
          </div>

          <div class="p-6 space-y-5">
            ${
              this.error !== null
                ? html`<div
                    class="px-4 py-3 text-sm border rounded-lg border-red-500/30 bg-red-500/10 text-red-300"
                  >
                    ${this.error}
                  </div>`
                : nothing
            }

            <div class="grid grid-cols-2 gap-3">
              ${seats.map((c, i) => this.renderSeat(c, i))}
            </div>

            <div>
              <div class="mb-2 text-xs font-medium text-zinc-400">
                Lien d'invitation
              </div>
              <button
                class="flex items-center w-full gap-3 px-4 py-3 text-left transition border rounded-lg border-white/10 bg-black/30 hover:border-emerald-400/50"
                ?disabled=${this.link === ""}
                @click=${() => void this.copy()}
              >
                <span class="flex-1 font-mono text-xs truncate text-zinc-300"
                  >${this.link === "" ? "Création de la partie…" : this.link}</span
                >
                <span
                  class="text-xs font-semibold ${
                    this.copied ? "text-emerald-400" : "text-zinc-400"
                  }"
                  >${this.copied ? "Copié ✓" : "Copier"}</span
                >
              </button>
              <div class="mt-2 text-xs text-zinc-500">
                Envoie-le à ton pote sur Discord. Vous êtes tous les deux dans
                le camp bleu, à vous de vous répartir le travail.
              </div>
            </div>
          </div>

          <div class="flex gap-3 px-6 pb-6">
            <button
              class="px-4 py-3 text-sm font-medium transition rounded-lg text-zinc-300 bg-white/5 hover:bg-white/10"
              @click=${() => this.leave()}
            >
              Quitter
            </button>
            <button
              class="flex-1 py-3 text-sm font-semibold tracking-wide uppercase transition rounded-lg disabled:opacity-40 disabled:cursor-not-allowed bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
              ?disabled=${this.lobbyId === null || this.starting}
              @click=${() => this.start()}
            >
              ${
                this.starting
                  ? "Lancement…"
                  : ready
                    ? "Lancer la mission"
                    : "Lancer sans attendre"
              }
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private renderSeat(c: ClientInfo | null, i: number) {
    if (c === null) {
      return html`<div
        class="flex items-center gap-3 p-3 border border-dashed rounded-xl border-white/10 text-zinc-500"
      >
        <div
          class="flex items-center justify-center w-10 h-10 rounded-full bg-white/5 animate-pulse"
        >
          ?
        </div>
        <div class="text-sm">${i === 0 ? "Connexion…" : "En attente…"}</div>
      </div>`;
    }
    const me = c.clientID === this.myClientID;
    return html`<div
      class="flex items-center gap-3 p-3 border rounded-xl border-emerald-400/30 bg-emerald-400/5"
    >
      <div
        class="flex items-center justify-center w-10 h-10 text-sm font-bold rounded-full bg-sky-500/20 text-sky-300"
      >
        ${c.username.slice(0, 2).toUpperCase()}
      </div>
      <div class="min-w-0">
        <div class="text-sm font-medium truncate">${c.username}</div>
        <div class="text-xs text-zinc-400">${me ? "Toi" : "Coéquipier"}</div>
      </div>
    </div>`;
  }
}

let instance: CoopLobby | null = null;

export function openCoopLobby(
  mission: StoryMission,
  difficulty: Difficulty,
  bus: EventBus,
): void {
  if (instance === null) {
    instance = document.createElement("coop-lobby") as CoopLobby;
    document.body.appendChild(instance);
  }
  void instance.show(mission, difficulty, bus);
}
