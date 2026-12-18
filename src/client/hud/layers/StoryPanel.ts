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
  @state() private expanded = true;
  /** Where the bar sits: just under the game's own top HUD. */
  @state() private barTop = 6;
  private measureTicks = 0;
  @state() private progress: number[] = [];
  @state() private elapsed = 0;
  @state() private toast: string | null = null;
  @state() private showBriefing = false;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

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
    this.progress = this.mission.objectives.map(() => 0);
    this.elapsed = 0;
    this.toast = null;
    this.showBriefing = false;
    this.expanded = window.innerWidth >= 640;
    this.measureTicks = 0;
    this.status = this.mission.objectives.map(() => "");
  }

  getTickIntervalMs() {
    return 250;
  }

  tick() {
    const m = this.mission;
    if (m === null || this.finished) return;
    if (this.measureTicks++ % 4 === 0) this.placeBar();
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
    done.forEach((d, i) => {
      if (d && !this.done[i]) {
        this.flash(`Objectif accompli : ${objectiveLabel(m.objectives[i])}`);
      }
    });
    this.done = done;
    this.elapsed = seconds;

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

  /**
   * Finds the first height, down the top of the screen, where the bar's
   * width is free of the game's HUD panels (the bars and sidebars at the
   * top), so the bar never covers gold, troops or buttons.
   */
  private placeBar() {
    const w = Math.min(window.innerWidth * 0.94, 460);
    const cx = window.innerWidth / 2;
    const xs = [cx - w / 2 + 4, cx - w / 4, cx, cx + w / 4, cx + w / 2 - 4];
    const blocked = (y: number) =>
      xs.some((x) =>
        document.elementsFromPoint(x, y).some((el) => {
          if (this.contains(el)) return false;
          const tag = el.tagName;
          if (tag === "HTML" || tag === "BODY" || tag === "CANVAS") {
            return false;
          }
          if (el.id === "game-input-overlay") return false;
          const r = el.getBoundingClientRect();
          // Full-screen layers aren't panels.
          return r.height < window.innerHeight * 0.9;
        }),
      );
    const limit = window.innerHeight * 0.4;
    let top = 6;
    for (let y = 2; y < limit; y += 6) {
      if (!blocked(y)) {
        top = y === 2 ? 6 : y + 4;
        break;
      }
      top = y + 10;
    }
    if (top !== this.barTop) this.barTop = top;
  }

  private flash(text: string) {
    this.toast = text;
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toast = null), 4500);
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
    const progress = [...this.progress];
    let ok = false;
    switch (o.kind) {
      case "survive": {
        const left = Math.max(0, o.minutes * 60 - seconds);
        status[i] =
          left > 0
            ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")} restantes`
            : "";
        ok = left === 0 && me.isAlive();
        progress[i] = Math.min(1, seconds / (o.minutes * 60));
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
        progress[i] = Math.min(1, pct / o.percent);
        break;
      }
      case "eliminate": {
        const alive = o.targets.filter((t) =>
          this.game.players().some((p) => p.name() === t && p.isAlive()),
        );
        status[i] = `${o.targets.length - alive.length}/${o.targets.length} éliminés`;
        ok = settled && alive.length === 0;
        progress[i] = (o.targets.length - alive.length) / o.targets.length;
        break;
      }
    }
    this.status = status;
    this.progress = progress;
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
      ${
        (this.showIntro || this.showBriefing) && !this.outcome
          ? this.renderIntro(m)
          : nothing
      }
      ${this.toast ? this.renderToast(this.toast) : nothing}
      ${this.outcome ? nothing : this.renderMissionBar(m)}
    `;
  }

  private clock(m: StoryMission): { label: string; value: string } {
    const fmt = (t: number) =>
      `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
    if (this.game.inSpawnPhase()) {
      return { label: "Déploiement", value: "…" };
    }
    const i = m.objectives.findIndex(
      (o, k) => o.kind === "survive" && !this.done[k],
    );
    const o = m.objectives[i];
    if (o !== undefined && o.kind === "survive") {
      return {
        label: "Tenir encore",
        value: fmt(Math.max(0, o.minutes * 60 - this.elapsed)),
      };
    }
    return { label: "Durée", value: fmt(this.elapsed) };
  }

  /**
   * The mission bar, top centre above the game's own HUD: title, clock and
   * objectives with their progress. Tap to fold it to one line.
   */
  private renderMissionBar(m: StoryMission) {
    const clock = this.clock(m);
    const doneCount = this.done.filter(Boolean).length;
    return html`
      <div
        class="fixed z-[1500] left-1/2 -translate-x-1/2 w-[min(94vw,460px)] text-amber-50 rounded-xl border-2 border-amber-500/80 shadow-[0_4px_24px_rgba(0,0,0,0.6)] pointer-events-auto"
        style="top: max(${this.barTop}px, env(safe-area-inset-top)); background: linear-gradient(180deg, rgba(58,45,24,0.96), rgba(24,19,12,0.96)); font-family: Georgia, serif;"
      >
        <div class="flex items-center gap-2 px-3 py-1.5">
          <button
            class="flex items-center flex-1 min-w-0 gap-2 text-left"
            @click=${() => (this.expanded = !this.expanded)}
          >
            <span class="text-lg">🎖️</span>
            <span class="min-w-0">
              <span
                class="block text-[10px] leading-tight tracking-[0.2em] uppercase text-amber-400 truncate"
                >Mission · ${m.date}</span
              >
              <span class="block text-sm font-bold leading-tight truncate"
                >${m.title}</span
              >
            </span>
          </button>
          <div class="text-right shrink-0">
            <div
              class="text-[10px] leading-tight tracking-widest uppercase text-amber-400"
            >
              ${clock.label}
            </div>
            <div class="font-mono text-lg font-bold leading-tight text-yellow-300">
              ${clock.value}
            </div>
          </div>
          <div
            class="px-2 py-0.5 text-xs font-bold rounded-full shrink-0 ${
              doneCount === m.objectives.length
                ? "bg-green-700"
                : "bg-amber-800"
            }"
          >
            🎯 ${doneCount}/${m.objectives.length}
          </div>
          <button
            class="text-xs shrink-0 w-6"
            aria-label=${this.expanded ? "Replier" : "Déplier"}
            @click=${() => (this.expanded = !this.expanded)}
          >
            ${this.expanded ? "▴" : "▾"}
          </button>
        </div>
        ${
          this.expanded
            ? html`<div class="px-3 pb-2 space-y-1.5 border-t border-amber-700/50 pt-1.5">
                ${m.objectives.map(
                  (o, i) => html`<div class="text-xs sm:text-sm">
                    <div class="flex items-start gap-2">
                      <span>${this.done[i] ? "✅" : "🎯"}</span>
                      <span
                        class="flex-1 ${this.done[i] ? "line-through opacity-60" : ""}"
                        >${objectiveLabel(o)}</span
                      >
                      ${
                        this.status[i] && !this.done[i]
                          ? html`<span class="text-amber-300 shrink-0"
                              >${this.status[i]}</span
                            >`
                          : nothing
                      }
                    </div>
                    <div class="h-1.5 mt-1 ml-6 overflow-hidden rounded-full bg-black/50">
                      <div
                        class="h-full ${this.done[i] ? "bg-green-500" : "bg-gradient-to-r from-amber-600 to-yellow-300"}"
                        style="width: ${Math.round((this.done[i] ? 1 : (this.progress[i] ?? 0)) * 100)}%"
                      ></div>
                    </div>
                  </div>`,
                )}
                <div class="flex items-center justify-between pt-1 text-[11px] text-amber-300/80">
                  <span>Vous commandez ${m.player.displayName}</span>
                  <button
                    class="px-2 py-0.5 rounded bg-amber-800/70 hover:bg-amber-700 text-amber-50"
                    @click=${() => (this.showBriefing = true)}
                  >
                    📜 Briefing
                  </button>
                </div>
              </div>`
            : nothing
        }
      </div>
    `;
  }

  private renderToast(text: string) {
    return html`
      <div
        class="fixed z-[1600] left-1/2 -translate-x-1/2 top-[28%] px-5 py-3 text-center rounded-xl border-2 border-yellow-400 shadow-2xl text-yellow-100 font-bold pointer-events-none"
        style="background: rgba(40,30,10,0.95); font-family: Georgia, serif;"
      >
        <div class="text-2xl">🏅</div>
        ${text}
      </div>
    `;
  }

  private renderIntro(m: StoryMission) {
    return html`
      <div
        class="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 pointer-events-auto"
        @click=${() => {
          this.showIntro = false;
          this.showBriefing = false;
        }}
      >
        <div
          class="max-w-lg max-h-[90vh] overflow-y-auto p-6 text-center rounded-xl border border-amber-700 shadow-2xl text-amber-50"
          style="background: radial-gradient(ellipse at top, #3b2f1e, #120e09); font-family: Georgia, serif;"
        >
          <div class="text-xs tracking-[0.3em] uppercase text-amber-400">
            ${m.date} · ${m.location}
          </div>
          <h2 class="mt-1 text-3xl font-bold">${m.title}</h2>
          ${
            this.showBriefing
              ? m.briefing.map(
                  (para) =>
                    html`<p class="mt-3 text-left text-amber-100/90">${para}</p>`,
                )
              : html`<p class="mt-3 text-amber-100/90">
                  ${m.briefing[m.briefing.length - 1]}
                </p>`
          }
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
            ${this.showBriefing ? "Reprendre" : "À vos ordres"}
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
