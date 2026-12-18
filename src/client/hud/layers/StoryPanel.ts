/**
 * Story mode's in-game panel: the mission's objectives, live, and the
 * debrief once the mission is won or lost. It also lands the player's
 * nation at its historical position during the spawn phase.
 *
 * Only active in a game with GameConfig.story whose mission the campaign
 * menu left in sessionStorage (story/StoryProgress.ts setActiveMission).
 */

import { Difficulty } from "@openfront/engine-api/game/GameTypes";
import type { EventBus } from "@openfront/shared/EventBus";
import { html, LitElement, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import type { Controller } from "../../Controller";
import {
  findMission,
  objectiveLabel,
  type MissionObjective,
  type StoryMission,
} from "../../story/Campaigns";
import {
  activeMission,
  DIFFICULTIES,
  difficultyIndex,
  loadProgress,
  type MissionResult,
  rankFor,
  recordDefeat,
  recordVictory,
} from "../../story/StoryProgress";
import { SendSpawnIntentEvent } from "../../Transport";
import type { GameView } from "../../view";

const REOPEN_KEY = "openfront.story.reopen";

type Outcome =
  | { kind: "victory"; result: MissionResult | null; seconds: number }
  | { kind: "defeat"; seconds: number };

@customElement("story-panel")
export class StoryPanel extends LitElement implements Controller {
  game!: GameView;
  eventBus!: EventBus;

  @state() private mission: StoryMission | null = null;
  @state() private done: boolean[] = [];
  @state() private status: string[] = [];
  @state() private outcome: Outcome | null = null;
  @state() private showIntro = true;
  @state() private collapsed = false;

  private lastSpawnTick = -1000;
  private everSpawned = false;
  private finished = false;
  private difficulty: Difficulty = Difficulty.Medium;

  createRenderRoot() {
    return this;
  }

  init() {
    this.mission = null;
    this.outcome = null;
    this.finished = false;
    this.everSpawned = false;
    this.showIntro = true;
    this.lastSpawnTick = -1000;
    const story = this.game.config().gameConfig().story;
    const active = activeMission();
    if (story === undefined || active === null) return;
    this.mission = findMission(active.id)?.mission ?? null;
    this.difficulty =
      active.difficulty ?? this.game.config().gameConfig().difficulty;
    if (this.mission === null) return;
    this.done = this.mission.objectives.map(() => false);
    this.status = this.mission.objectives.map(() => "");
  }

  getTickIntervalMs() {
    return 250;
  }

  tick() {
    const m = this.mission;
    if (m === null || this.finished) return;
    const me = this.game.myPlayer();

    if (this.game.inSpawnPhase()) {
      this.autoSpawn(m);
      return;
    }
    if (me === null) return;
    if (me.hasSpawned()) this.everSpawned = true;

    const seconds = this.game.elapsedGameSeconds();
    // Nations need a moment after the spawn phase to show up.
    const settled = this.game.ticksSinceStart() > 30;

    const done = m.objectives.map((o, i) =>
      this.done[i] ? true : this.check(o, seconds, settled, i),
    );
    this.done = done;

    if (!me.isAlive() && this.everSpawned && settled) {
      this.finish({ kind: "defeat", seconds });
      return;
    }
    if (done.every(Boolean)) {
      this.finish({
        kind: "victory",
        result: recordVictory(m.id, seconds, this.difficulty),
        seconds,
      });
      return;
    }
    if (this.game.gameOver()) {
      // The engine decided the game: our side outlasted or outgrew every
      // other, or lost.
      if (me.isAlive()) {
        this.finish({
          kind: "victory",
          result: recordVictory(m.id, seconds, this.difficulty),
          seconds,
        });
      } else {
        this.finish({ kind: "defeat", seconds });
      }
    }
  }

  private finish(o: Outcome) {
    this.finished = true;
    if (o.kind === "defeat" && this.mission) recordDefeat(this.mission.id);
    this.outcome = o;
  }

  private check(
    o: MissionObjective,
    seconds: number,
    settled: boolean,
    i: number,
  ): boolean {
    const me = this.game.myPlayer();
    if (me === null) return false;
    const status = [...this.status];
    let ok = false;
    switch (o.kind) {
      case "survive": {
        const left = Math.max(0, o.minutes * 60 - seconds);
        status[i] =
          left > 0
            ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")} restantes`
            : "";
        ok = left === 0 && me.isAlive();
        break;
      }
      case "territory": {
        const team = me.team();
        let tiles = 0;
        for (const p of this.game.players()) {
          if (p === me || (team !== null && p.team() === team)) {
            tiles += p.numTilesOwned();
          }
        }
        const pct = (100 * tiles) / Math.max(1, this.game.numLandTiles());
        status[i] = `${pct.toFixed(1)} % / ${o.percent} %`;
        ok = pct >= o.percent;
        break;
      }
      case "eliminate": {
        const alive = o.targets.filter((t) =>
          this.game.players().some((p) => p.name() === t && p.isAlive()),
        );
        status[i] = `${o.targets.length - alive.length}/${o.targets.length} éliminés`;
        ok = settled && alive.length === 0;
        break;
      }
    }
    this.status = status;
    return ok;
  }

  /** Spawns on free land closest to the mission's position. */
  private autoSpawn(m: StoryMission) {
    const me = this.game.myPlayer();
    if (me?.hasSpawned()) return;
    const t = this.game.ticks();
    if (t - this.lastSpawnTick < 20) return;
    const [cx, cy] = m.player.spawn;
    for (let r = 0; r <= 40; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (const dy of r === 0 ? [0] : [-r, r]) {
          if (this.trySpawn(cx + dx, cy + dy)) return;
        }
      }
      for (let dy = -r + 1; dy <= r - 1; dy++) {
        for (const dx of [-r, r]) {
          if (this.trySpawn(cx + dx, cy + dy)) return;
        }
      }
    }
  }

  private trySpawn(x: number, y: number): boolean {
    if (!this.game.isValidCoord(x, y)) return false;
    const tile = this.game.ref(x, y);
    if (!this.game.isLand(tile) || this.game.hasOwner(tile)) return false;
    this.eventBus.emit(new SendSpawnIntentEvent(tile));
    this.lastSpawnTick = this.game.ticks();
    return true;
  }

  private backToHQ(missionId: string | null) {
    try {
      sessionStorage.setItem(REOPEN_KEY, missionId ?? "menu");
    } catch {
      // ignore
    }
    window.location.href = "/";
  }

  render() {
    const m = this.mission;
    if (m === null) return nothing;
    return html`
      ${this.outcome ? this.renderOutcome(m, this.outcome) : nothing}
      ${this.showIntro && !this.outcome ? this.renderIntro(m) : nothing}
      ${this.renderObjectives(m)}
    `;
  }

  private renderObjectives(m: StoryMission) {
    return html`
      <div
        class="fixed z-[60] left-2 top-[72px] sm:top-[84px] max-w-[260px] sm:max-w-[320px] text-amber-50 rounded-lg border border-amber-800/70 shadow-lg pointer-events-auto"
        style="background: rgba(28,23,16,0.88); font-family: Georgia, serif;"
      >
        <button
          class="flex items-center justify-between w-full gap-2 px-3 py-2 text-left"
          @click=${() => (this.collapsed = !this.collapsed)}
        >
          <span class="text-xs tracking-widest uppercase text-amber-400"
            >🎖️ ${m.title}</span
          >
          <span class="text-xs">${this.collapsed ? "▸" : "▾"}</span>
        </button>
        ${
          this.collapsed
            ? nothing
            : html`<ul class="px-3 pb-2 space-y-1 text-xs sm:text-sm">
                ${m.objectives.map(
                  (o, i) => html`<li class="flex gap-2">
                    <span>${this.done[i] ? "✅" : "⬜"}</span>
                    <span class=${this.done[i] ? "line-through opacity-60" : ""}>
                      ${objectiveLabel(o)}
                      ${
                        this.status[i] && !this.done[i]
                          ? html`<span class="block text-amber-300/80"
                              >${this.status[i]}</span
                            >`
                          : nothing
                      }
                    </span>
                  </li>`,
                )}
              </ul>`
        }
      </div>
    `;
  }

  private renderIntro(m: StoryMission) {
    return html`
      <div
        class="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 pointer-events-auto"
        @click=${() => (this.showIntro = false)}
      >
        <div
          class="max-w-lg p-6 text-center rounded-xl border border-amber-700 shadow-2xl text-amber-50"
          style="background: radial-gradient(ellipse at top, #3b2f1e, #120e09); font-family: Georgia, serif;"
        >
          <div class="text-xs tracking-[0.3em] uppercase text-amber-400">
            ${m.date} · ${m.location}
          </div>
          <h2 class="mt-1 text-3xl font-bold">${m.title}</h2>
          <p class="mt-3 text-amber-100/90">${m.briefing[m.briefing.length - 1]}</p>
          <ul class="mt-4 space-y-1 text-left">
            ${m.objectives.map(
              (o) => html`<li>🎯 ${objectiveLabel(o)}</li>`,
            )}
          </ul>
          <p class="mt-4 text-xs text-amber-300/70">
            Vous commandez ${m.player.displayName}. Votre nation se déploie
            automatiquement à sa position historique.
          </p>
          <button
            class="px-6 py-2 mt-5 font-bold tracking-wider uppercase rounded bg-red-800 hover:bg-red-700"
          >
            À vos ordres
          </button>
        </div>
      </div>
    `;
  }

  private renderOutcome(m: StoryMission, o: Outcome) {
    const victory = o.kind === "victory";
    const result = o.kind === "victory" ? o.result : null;
    const p = loadProgress();
    const rank = rankFor(p.xp);
    const mins = Math.floor(o.seconds / 60);
    return html`
      <div
        class="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/75 pointer-events-auto"
      >
        <div
          class="w-full max-w-lg p-6 rounded-xl border shadow-2xl text-amber-50 ${
            victory ? "border-amber-500" : "border-red-800"
          }"
          style="background: radial-gradient(ellipse at top, ${
            victory ? "#4a3a1e" : "#3a1a14"
          }, #100c08); font-family: Georgia, serif;"
        >
          <div class="text-center">
            <div class="text-5xl">${victory ? "🏆" : "🕯️"}</div>
            <div class="mt-2 text-xs tracking-[0.3em] uppercase text-amber-400">
              Rapport de mission · ${m.title}
            </div>
            <h2 class="text-3xl font-bold ${victory ? "text-yellow-300" : "text-red-300"}">
              ${victory ? "Mission accomplie" : "Mission échouée"}
            </h2>
          </div>
          <p class="mt-4 leading-relaxed text-amber-100/90">
            ${
              victory
                ? m.debrief
                : "Vos lignes ont cédé. L'état-major vous accorde une nouvelle chance : tirez les leçons de cet échec et repartez au combat."
            }
          </p>
          <div class="mt-4 space-y-1 text-sm">
            <div>⏱️ Durée : ${mins} min ${Math.floor(o.seconds % 60)} s</div>
            <div>
              ⚔️ Difficulté :
              ${DIFFICULTIES[difficultyIndex(this.difficulty)].label}
            </div>
            ${
              result
                ? html`
                    <div>
                      ✨ +${result.xpGained} XP
                      ${result.firstVictory ? "" : "(mission rejouée)"}
                    </div>
                    ${
                      result.medal
                        ? html`<div class="text-yellow-300">
                            ${result.medal.icon} Décoré : ${result.medal.name}
                          </div>`
                        : nothing
                    }
                    ${
                      result.rankAfter !== result.rankBefore
                        ? html`<div class="text-yellow-300">
                            🎖️ Promotion : ${result.rankAfter} !
                          </div>`
                        : nothing
                    }
                  `
                : nothing
            }
            <div class="text-amber-300/70">
              Grade actuel : ${rank.current.insignia} ${rank.current.name} ·
              ${p.xp} XP
            </div>
          </div>
          <div class="grid gap-2 mt-6 sm:grid-cols-2">
            <button
              class="py-3 font-bold tracking-wider uppercase rounded bg-amber-700 hover:bg-amber-600"
              @click=${() => this.backToHQ(victory ? null : m.id)}
            >
              ${victory ? "Retour au QG" : "Réessayer"}
            </button>
            <button
              class="py-3 tracking-wider uppercase rounded bg-black/40 hover:bg-black/60"
              @click=${() => (this.outcome = null)}
            >
              Observer la carte
            </button>
          </div>
        </div>
      </div>
    `;
  }
}
