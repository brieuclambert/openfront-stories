/**
 * The story-mode menu: the character's file, the campaigns and their
 * missions, and each mission's briefing. Loaded on demand from Main (it is
 * not part of the homepage's first chunk). Launching a mission dispatches
 * `start-story` with the mission, which Main hands to the solo modal.
 */

import type { Difficulty } from "@openfront/engine-api/game/GameTypes";
import { html, LitElement, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import {
  CAMPAIGNS,
  DIFFICULTY_LABEL,
  findMission,
  objectiveLabel,
  type StoryCampaign,
  type StoryMission,
  type StorySide,
} from "./Campaigns";
import {
  allMedals,
  BRANCHES,
  campaignDone,
  DIFFICULTIES,
  isUnlocked,
  loadProgress,
  officerUsername,
  PORTRAITS,
  rankFor,
  resetProgress,
  saveProgress,
  setActiveMission,
  type StoryBranch,
  type StoryProgress,
} from "./StoryProgress";

const SIDE_COLOR: Record<StorySide, string> = {
  Blue: "text-sky-300 border-sky-400/40 bg-sky-900/30",
  Red: "text-red-300 border-red-400/40 bg-red-900/30",
  Yellow: "text-yellow-200 border-yellow-400/40 bg-yellow-900/20",
  Green: "text-green-300 border-green-400/40 bg-green-900/30",
};

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  return `${m} min ${String(Math.floor(s % 60)).padStart(2, "0")} s`;
}

@customElement("story-mode-modal")
export class StoryModeModal extends LitElement {
  @state() private open = false;
  @state() private progress: StoryProgress = loadProgress();
  @state() private campaignId = CAMPAIGNS[0].id;
  @state() private missionId: string | null = null;
  @state() private tab: "campaigns" | "file" = "campaigns";
  // Character creation form.
  @state() private draftName = "";
  @state() private draftPortrait = PORTRAITS[0];
  @state() private draftBranch: StoryBranch = "army";
  /** The difficulty picked in the briefing; null = the mission's own. */
  @state() private difficulty: Difficulty | null = null;

  createRenderRoot() {
    return this;
  }

  show(missionId?: string) {
    this.progress = loadProgress();
    // A mission id opens its briefing; a campaign id, or nothing, opens the
    // mission list (on that campaign).
    const found = missionId ? findMission(missionId) : null;
    const campaign = CAMPAIGNS.find((c) => c.id === missionId);
    this.tab = "campaigns";
    if (found) {
      this.campaignId = found.campaign.id;
      this.missionId = found.mission.id;
    } else {
      this.missionId = null;
      if (campaign) this.campaignId = campaign.id;
    }
    this.open = true;
    document.body.style.overflow = "hidden";
  }

  close() {
    this.open = false;
    this.missionId = null;
    document.body.style.overflow = "";
  }

  private get campaign(): StoryCampaign {
    return CAMPAIGNS.find((c) => c.id === this.campaignId) ?? CAMPAIGNS[0];
  }

  private createCharacter() {
    const name = this.draftName.trim().slice(0, 32);
    if (name.length < 2) return;
    const p = loadProgress();
    p.character = {
      name,
      portrait: this.draftPortrait,
      branch: this.draftBranch,
    };
    saveProgress(p);
    this.progress = p;
  }

  private launch(mission: StoryMission) {
    const difficulty = this.difficulty ?? mission.difficulty;
    setActiveMission(mission.id, difficulty);
    const username =
      officerUsername(this.progress) ?? mission.player.displayName;
    document.dispatchEvent(
      new CustomEvent("start-story", {
        detail: { mission, difficulty, username },
      }),
    );
    this.close();
  }

  private launchCoop(mission: StoryMission) {
    const difficulty = this.difficulty ?? mission.difficulty;
    document.dispatchEvent(
      new CustomEvent("start-coop", { detail: { mission, difficulty } }),
    );
    this.close();
  }

  render() {
    if (!this.open) return nothing;
    return html`
      <div
        class="fixed inset-0 z-[9999] flex items-stretch justify-center bg-black/80 backdrop-blur-sm"
        @click=${(e: Event) => {
          if (e.target === e.currentTarget) this.close();
        }}
      >
        <div
          class="relative flex flex-col w-full max-w-6xl m-0 sm:m-4 overflow-hidden text-amber-50 border sm:rounded-xl border-amber-900/60 shadow-2xl"
          style="background: radial-gradient(ellipse at top, #3b2f1e 0%, #1c1710 55%, #0f0c08 100%); font-family: Georgia, 'Times New Roman', serif;"
        >
          ${this.renderHeader()}
          <div class="flex-1 overflow-y-auto">
            ${
              this.progress.character === null
                ? this.renderCreation()
                : this.missionId !== null
                  ? this.renderBriefing()
                  : this.tab === "file"
                    ? this.renderFile()
                    : this.renderCampaigns()
            }
          </div>
        </div>
      </div>
    `;
  }

  private renderHeader() {
    const c = this.progress.character;
    const rank = rankFor(this.progress.xp);
    return html`
      <div
        class="flex items-center gap-3 px-4 py-3 border-b border-amber-900/60 bg-black/30"
      >
        ${
          this.missionId !== null
            ? html`<button
                class="px-3 py-1 text-sm rounded bg-amber-900/40 hover:bg-amber-800/60"
                @click=${() => (this.missionId = null)}
              >
                ← Retour
              </button>`
            : nothing
        }
        <div class="flex-1 min-w-0">
          <div class="text-xs tracking-[0.3em] uppercase text-amber-400/80">
            OpenFront · Mode Histoire
          </div>
          ${
            c
              ? html`<div class="truncate text-sm sm:text-base">
                  ${c.portrait} ${rank.current.insignia}
                  <span class="font-bold">${rank.current.name} ${c.name}</span>
                  <span class="text-amber-300/70"
                    >· ${this.progress.xp} XP</span
                  >
                </div>`
              : html`<div class="text-sm">Nouveau dossier</div>`
          }
        </div>
        ${
          c && this.missionId === null
            ? html`<div class="flex gap-1 text-sm">
                ${(["campaigns", "file"] as const).map(
                  (t) =>
                    html`<button
                      class="px-3 py-1 rounded ${
                        this.tab === t
                          ? "bg-amber-700 text-white"
                          : "bg-amber-900/30 hover:bg-amber-800/50"
                      }"
                      @click=${() => (this.tab = t)}
                    >
                      ${t === "campaigns" ? "Campagnes" : "Dossier"}
                    </button>`,
                )}
              </div>`
            : nothing
        }
        <button
          aria-label="Fermer"
          class="w-9 h-9 text-xl rounded-full hover:bg-white/10"
          @click=${() => this.close()}
        >
          ✕
        </button>
      </div>
    `;
  }

  private renderCreation() {
    return html`
      <div class="max-w-xl p-6 mx-auto space-y-6">
        <div class="text-center">
          <div class="text-5xl">📜</div>
          <h2 class="mt-2 text-2xl font-bold">Ordre d'incorporation</h2>
          <p class="mt-2 text-amber-200/80">
            1940. L'Europe est en guerre. Vous venez d'être nommé
            sous-lieutenant. Votre carrière vous mènera, de grade en grade, de
            la Manche aux rizières du Vietnam.
          </p>
        </div>
        <label class="block">
          <span class="text-sm text-amber-300">Nom de l'officier</span>
          <input
            class="w-full px-3 py-2 mt-1 text-lg rounded bg-black/40 border border-amber-800 focus:outline-none focus:border-amber-500"
            maxlength="32"
            placeholder="ex. Jean Moreau"
            .value=${this.draftName}
            @input=${(e: Event) =>
              (this.draftName = (e.target as HTMLInputElement).value)}
          />
        </label>
        <div>
          <div class="mb-1 text-sm text-amber-300">Portrait</div>
          <div class="flex flex-wrap gap-2">
            ${PORTRAITS.map(
              (p) =>
                html`<button
                  class="w-12 h-12 text-2xl rounded ${
                    this.draftPortrait === p
                      ? "bg-amber-700 ring-2 ring-amber-300"
                      : "bg-black/40 hover:bg-amber-900/50"
                  }"
                  @click=${() => (this.draftPortrait = p)}
                >
                  ${p}
                </button>`,
            )}
          </div>
        </div>
        <div>
          <div class="mb-1 text-sm text-amber-300">Arme d'origine</div>
          <div class="grid gap-2 sm:grid-cols-3">
            ${(Object.keys(BRANCHES) as StoryBranch[]).map((b) => {
              const br = BRANCHES[b];
              return html`<button
                class="p-3 text-left rounded border ${
                  this.draftBranch === b
                    ? "border-amber-400 bg-amber-800/50"
                    : "border-amber-900 bg-black/30 hover:bg-amber-900/40"
                }"
                @click=${() => (this.draftBranch = b)}
              >
                <div class="text-lg">${br.icon} ${br.label}</div>
                <div class="text-xs text-amber-200/70">${br.perk}</div>
              </button>`;
            })}
          </div>
        </div>
        <button
          class="w-full py-3 text-lg font-bold tracking-wider uppercase rounded bg-amber-700 hover:bg-amber-600 disabled:opacity-40"
          ?disabled=${this.draftName.trim().length < 2}
          @click=${() => this.createCharacter()}
        >
          Signer l'engagement
        </button>
      </div>
    `;
  }

  private renderCampaigns() {
    const p = this.progress;
    return html`
      <div class="p-4 space-y-4">
        <div class="flex gap-2 pb-1 overflow-x-auto">
          ${CAMPAIGNS.map((c) => {
            const done = campaignDone(p, c.id);
            return html`<button
              class="shrink-0 px-4 py-2 text-left rounded-lg border ${
                c.id === this.campaignId
                  ? "border-amber-400 bg-amber-800/40"
                  : "border-amber-900/60 bg-black/30 hover:bg-amber-900/30"
              }"
              @click=${() => (this.campaignId = c.id)}
            >
              <div class="font-bold">${c.emblem} ${c.title}</div>
              <div class="text-xs text-amber-300/70">
                ${c.period} · ${done}/${c.missions.length} missions
              </div>
            </button>`;
          })}
        </div>
        <p class="italic text-amber-200/80">${this.campaign.summary}</p>
        <ol class="relative space-y-3 border-l-2 border-amber-800/60 ml-3">
          ${this.campaign.missions.map((m, i) => {
            const unlocked = isUnlocked(p, m.id);
            const rec = p.missions[m.id];
            return html`<li class="ml-5">
              <span
                class="absolute -left-[13px] flex items-center justify-center w-6 h-6 text-xs rounded-full ${
                  rec
                    ? "bg-green-700"
                    : unlocked
                      ? "bg-amber-600"
                      : "bg-gray-700"
                }"
                >${rec ? "✓" : i + 1}</span
              >
              <button
                class="w-full p-3 text-left rounded-lg border transition ${
                  unlocked
                    ? "border-amber-800 bg-black/30 hover:bg-amber-900/40 hover:border-amber-500"
                    : "border-gray-800 bg-black/20 opacity-50 cursor-not-allowed"
                }"
                ?disabled=${!unlocked}
                @click=${() => {
                  this.missionId = m.id;
                  this.difficulty = null;
                }}
              >
                <div
                  class="flex flex-wrap items-baseline justify-between gap-2"
                >
                  <span class="text-lg font-bold"
                    >${unlocked ? m.title : "Mission classée secret"}</span
                  >
                  <span class="text-xs tracking-wider uppercase text-amber-400"
                    >${m.date} · ${m.location}</span
                  >
                </div>
                <div class="mt-1 text-xs text-amber-200/70">
                  ${DIFFICULTY_LABEL[m.difficulty]} · ${m.xp} XP
                  ${m.medal ? html` · ${m.medal.icon} ${m.medal.name}` : nothing}
                  ${
                    rec
                      ? html` ·
                          <span class="text-green-400"
                            >Accomplie en
                            ${formatTime(rec.bestSeconds)}${
                              rec.bestDifficulty
                                ? ` · ${DIFFICULTY_LABEL[rec.bestDifficulty]}`
                                : ""
                            }</span
                          >`
                      : nothing
                  }
                </div>
              </button>
            </li>`;
          })}
        </ol>
      </div>
    `;
  }

  private renderBriefing() {
    const m = this.campaign.missions.find((x) => x.id === this.missionId);
    if (!m) return nothing;
    const bySide = new Map<StorySide, string[]>();
    bySide.set(m.humanTeam, [`${m.player.displayName} (vous)`]);
    for (const n of m.nations) {
      const list = bySide.get(n.team) ?? [];
      list.push(n.displayName ?? n.name);
      bySide.set(n.team, list);
    }
    return html`
      <div class="max-w-3xl p-4 mx-auto space-y-5 sm:p-6">
        <div>
          <div class="text-xs tracking-[0.3em] uppercase text-amber-400">
            Briefing · ${m.date} · ${m.location}
          </div>
          <h2 class="text-3xl font-bold">${m.title}</h2>
          <div class="mt-1 text-sm text-amber-300/80">
            <span class="font-bold"
              >${officerUsername(this.progress) ?? ""}</span
            >
            prend le commandement :
            <span class="font-bold">${m.player.displayName}</span>
          </div>
        </div>
        <div
          class="p-4 space-y-3 leading-relaxed rounded border border-amber-900/60 bg-[#e8dcc0] text-[#2a2016] shadow-inner"
        >
          ${m.briefing.map((para) => html`<p>${para}</p>`)}
        </div>
        <div>
          <h3 class="mb-2 text-sm tracking-widest uppercase text-amber-400">
            Objectifs
          </h3>
          <ul class="space-y-1">
            ${m.objectives.map(
              (o) =>
                html`<li class="flex gap-2">
                  <span>🎯</span><span>${objectiveLabel(o)}</span>
                </li>`,
            )}
            <li class="flex gap-2 text-amber-200/70">
              <span>☠️</span><span>Échec si votre nation est anéantie</span>
            </li>
          </ul>
        </div>
        <div>
          <h3 class="mb-2 text-sm tracking-widest uppercase text-amber-400">
            Forces en présence
          </h3>
          <div class="grid gap-2 sm:grid-cols-2">
            ${[...bySide.entries()].map(
              ([side, names]) =>
                html`<div class="p-3 rounded border ${SIDE_COLOR[side]}">
                  <div class="mb-1 font-bold">
                    ${m.sides[side] ?? side}
                    ${side === m.humanTeam ? " · votre camp" : ""}
                  </div>
                  <div class="text-sm opacity-90">${names.join(" · ")}</div>
                </div>`,
            )}
          </div>
        </div>
        <p class="text-xs text-amber-300/60">
          Armes stratégiques (bombes atomiques, silos, SAM) indisponibles à
          cette époque. Votre nation apparaît automatiquement à sa position
          historique.
        </p>
        <div>
          <h3 class="mb-2 text-sm tracking-widest uppercase text-amber-400">
            Difficulté
          </h3>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
            ${DIFFICULTIES.map((d) => {
              const chosen = (this.difficulty ?? m.difficulty) === d.difficulty;
              return html`<button
                class="p-2 text-left rounded border ${
                  chosen
                    ? "border-amber-400 bg-amber-800/50"
                    : "border-amber-900 bg-black/30 hover:bg-amber-900/40"
                }"
                @click=${() => (this.difficulty = d.difficulty)}
              >
                <div class="font-bold">
                  ${d.label}
                  ${
                    d.difficulty === m.difficulty
                      ? html`<span class="text-xs text-amber-300/70"
                          >(conseillé)</span
                        >`
                      : nothing
                  }
                </div>
                <div class="text-xs text-amber-200/70">${d.hint}</div>
                <div class="text-xs text-yellow-300">
                  ${Math.round(m.xp * d.xp)} XP
                </div>
              </button>`;
            })}
          </div>
        </div>
        <button
          class="w-full py-4 text-xl font-bold tracking-widest uppercase rounded-lg bg-red-800 hover:bg-red-700 shadow-lg"
          @click=${() => this.launch(m)}
        >
          ▶ Lancer la mission
        </button>
        <button
          class="w-full py-3 -mt-2 text-base font-bold tracking-widest uppercase border rounded-lg border-sky-400/50 text-sky-200 bg-sky-900/30 hover:bg-sky-800/40"
          @click=${() => this.launchCoop(m)}
        >
          👥 Jouer à deux
        </button>
        ${
          this.progress.missions[m.id]
            ? html`<button
                class="block mx-auto text-xs underline text-amber-300/60 hover:text-amber-200"
                @click=${() => {
                  if (
                    confirm(
                      "Annuler la victoire sur cette mission ? Elle redeviendra à accomplir (l'XP et la médaille obtenues sont conservées).",
                    )
                  ) {
                    const p = loadProgress();
                    delete p.missions[m.id];
                    saveProgress(p);
                    this.progress = p;
                  }
                }}
              >
                Marquer comme non accomplie
              </button>`
            : nothing
        }
      </div>
    `;
  }

  private renderFile() {
    const p = this.progress;
    const c = p.character!;
    const rank = rankFor(p.xp);
    const medals = allMedals();
    const missionsTotal = CAMPAIGNS.reduce((n, x) => n + x.missions.length, 0);
    return html`
      <div class="max-w-3xl p-4 mx-auto space-y-6 sm:p-6">
        <div class="flex items-center gap-4">
          <div
            class="flex items-center justify-center w-20 h-20 text-5xl rounded-full bg-amber-900/50 border-2 border-amber-600"
          >
            ${c.portrait}
          </div>
          <div>
            <div class="text-2xl font-bold">${c.name}</div>
            <div class="text-amber-300">
              ${rank.current.insignia} ${rank.current.name} ·
              ${BRANCHES[c.branch].icon} ${BRANCHES[c.branch].label}
            </div>
          </div>
        </div>
        <div>
          <div class="flex justify-between text-sm">
            <span>${p.xp} XP</span>
            <span class="text-amber-300/70"
              >${
                rank.next
                  ? `Prochain grade : ${rank.next.name} (${rank.next.xp} XP)`
                  : "Grade maximal atteint"
              }</span
            >
          </div>
          <div class="h-3 mt-1 overflow-hidden rounded-full bg-black/50">
            <div
              class="h-full bg-gradient-to-r from-amber-600 to-yellow-300"
              style="width: ${Math.round(rank.progress * 100)}%"
            ></div>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center">
          ${[
            ["Missions", `${Object.keys(p.missions).length}/${missionsTotal}`],
            ["Victoires", String(p.victories)],
            ["Défaites", String(p.defeats)],
          ].map(
            ([k, v]) =>
              html`<div class="p-3 rounded bg-black/30">
                <div class="text-2xl font-bold">${v}</div>
                <div class="text-xs uppercase text-amber-300/70">${k}</div>
              </div>`,
          )}
        </div>
        <div>
          <h3 class="mb-2 text-sm tracking-widest uppercase text-amber-400">
            Décorations
          </h3>
          <div class="grid gap-2 sm:grid-cols-2">
            ${medals.map((md) => {
              const has = p.medals.includes(md.id);
              return html`<div
                class="flex items-center gap-3 p-2 rounded ${
                  has ? "bg-amber-900/40" : "bg-black/20 opacity-40"
                }"
              >
                <span class="text-2xl">${has ? md.icon : "❔"}</span>
                <div>
                  <div class="text-sm font-bold">${md.name}</div>
                  <div class="text-xs text-amber-300/70">${md.mission}</div>
                </div>
              </div>`;
            })}
          </div>
        </div>
        <button
          class="text-xs underline text-red-300/70 hover:text-red-300"
          @click=${() => {
            if (
              confirm(
                "Effacer le dossier de cet officier et toute sa progression ?",
              )
            ) {
              resetProgress();
              this.progress = loadProgress();
              this.tab = "campaigns";
            }
          }}
        >
          Réformer l'officier (réinitialiser la progression)
        </button>
      </div>
    `;
  }
}

let instance: StoryModeModal | null = null;

export function openStoryMode(missionId?: string): void {
  if (instance === null) {
    instance = document.createElement("story-mode-modal") as StoryModeModal;
    document.body.appendChild(instance);
  }
  instance.show(missionId);
}
