/**
 * Story mode's in-game panel: the mission's objectives, live, and the
 * debrief once the mission is won or lost. It also lands the player's
 * nation at its historical position during the spawn phase.
 *
 * Only active in a game with GameConfig.story whose mission the campaign
 * menu left in sessionStorage (story/StoryProgress.ts setActiveMission).
 */

import { Difficulty, PlayerType } from "@openfront/engine-api/game/GameTypes";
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

interface MissionStats {
  seconds: number;
  /** Our side's share of the land at the end, and its best. */
  territory: number;
  peakTerritory: number;
  objectives: { label: string; done: boolean }[];
  enemiesDown: number;
  enemiesTotal: number;
}

type Outcome =
  | {
      kind: "victory";
      result: MissionResult | null;
      reason: string;
      stats: MissionStats;
    }
  | { kind: "defeat"; reason: string; stats: MissionStats };

const pct = (x: number) => `${x.toFixed(1).replace(".", ",")} %`;
const clockText = (t: number) =>
  `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

@customElement("story-panel")
export class StoryPanel extends LitElement implements Controller {
  game!: GameView;
  eventBus!: EventBus;

  @state() private mission: StoryMission | null = null;
  @state() private done: boolean[] = [];
  @state() private status: string[] = [];
  @state() private outcome: Outcome | null = null;
  /** The gauges folded down to the clock. */
  @state() private folded = false;
  @state() private progress: number[] = [];
  @state() private elapsed = 0;
  @state() private toast: string | null = null;
  @state() private showBriefing = false;
  /** Per objective, what is left (eliminate: the targets still standing). */
  @state() private detail: string[] = [];
  /** Our side's share of the land, now and at its best. */
  @state() private territory = 0;
  private peakTerritory = 0;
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
    this.lastSpawnTick = -1000;
    const story = this.game.config().gameConfig().story;
    if (story === undefined) return;
    // The game names its mission (every player of a co-op game gets it);
    // older solo configs only have the one the player picked.
    const active = activeMission();
    const missionId = story.missionId ?? active?.id;
    if (missionId === undefined) return;
    this.mission = findMission(missionId)?.mission ?? null;
    this.difficulty =
      (active?.id === missionId ? active.difficulty : undefined) ??
      this.game.config().gameConfig().difficulty;
    if (this.mission === null) return;
    this.done = this.mission.objectives.map(() => false);
    this.progress = this.mission.objectives.map(() => 0);
    this.elapsed = 0;
    this.toast = null;
    this.showBriefing = false;
    this.folded = false;
    this.status = this.mission.objectives.map(() => "");
    this.detail = this.mission.objectives.map(() => "");
    this.territory = 0;
    this.peakTerritory = 0;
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
    done.forEach((d, i) => {
      if (d && !this.done[i]) {
        this.flash(`Objectif accompli : ${objectiveLabel(m.objectives[i])}`);
      }
    });
    this.done = done;
    this.elapsed = seconds;
    this.territory = this.teamShare(me.team());
    this.peakTerritory = Math.max(this.peakTerritory, this.territory);

    // In co-op, a player knocked out watches their partner play on: the
    // mission is lost only once the whole squad is.
    if (!this.squadAlive() && this.everSpawned && settled) {
      this.finish({
        kind: "defeat",
        reason: this.coop()
          ? "Toute l'escouade a été éliminée : il ne vous reste plus un seul territoire."
          : "Votre nation a été entièrement conquise : il ne vous reste plus un seul territoire.",
        stats: this.stats(m, seconds),
      });
      return;
    }
    if (done.every(Boolean)) {
      this.finish({
        kind: "victory",
        result: recordVictory(m.id, seconds, this.difficulty),
        reason: "Tous les objectifs de la mission sont remplis.",
        stats: this.stats(m, seconds),
      });
      return;
    }
    if (this.game.gameOver()) {
      // The engine decided the game: our side outlasted or outgrew every
      // other, or lost.
      // Ours only if the engine named our side (or us) the winner.
      const w = this.game.winner();
      const ourWin =
        this.squadAlive() &&
        w !== null &&
        ((w.kind === "team" && w.id === me.team()) ||
          (w.kind === "player" && w.id === me.id()));
      const stats = this.stats(m, seconds);
      if (ourWin) {
        this.finish({
          kind: "victory",
          result: recordVictory(m.id, seconds, this.difficulty),
          reason:
            stats.enemiesDown === stats.enemiesTotal
              ? "Toutes les forces ennemies ont été éliminées."
              : `Votre camp contrôle ${pct(this.territory)} des terres : il atteint le seuil de victoire (${pct(this.winThreshold(seconds))}).`,
          stats,
        });
      } else {
        this.finish({
          kind: "defeat",
          reason: this.defeatReason(w, seconds),
          stats,
        });
      }
    }
  }

  private coop(): boolean {
    return (
      this.game.players().filter((p) => p.type() === PlayerType.Human).length >
      1
    );
  }

  private winThreshold(seconds: number): number {
    return this.game.config().percentageTilesOwnedToWin(seconds);
  }

  /** A side's share (%) of the land. */
  private teamShare(team: string | null): number {
    if (team === null) return 0;
    let tiles = 0;
    for (const p of this.game.players()) {
      if (p.team() === team) tiles += p.numTilesOwned();
    }
    return (100 * tiles) / Math.max(1, this.game.numLandTiles());
  }

  private enemies() {
    const team = this.game.myPlayer()?.team() ?? null;
    return this.game
      .players()
      .filter((p) => p.type() === PlayerType.Nation && p.team() !== team);
  }

  private stats(m: StoryMission, seconds: number): MissionStats {
    const enemies = this.enemies();
    return {
      seconds,
      territory: this.territory,
      peakTerritory: this.peakTerritory,
      objectives: m.objectives.map((o, i) => ({
        label: objectiveLabel(o),
        done: this.done[i] ?? false,
      })),
      enemiesDown: enemies.filter((p) => !p.isAlive()).length,
      enemiesTotal: enemies.length,
    };
  }

  /** Why the engine ended the game against us. */
  private defeatReason(
    w: ReturnType<GameView["winner"]>,
    seconds: number,
  ): string {
    if (w !== null && w.kind === "team") {
      const share = this.teamShare(w.id);
      const bar = this.winThreshold(seconds);
      if (share >= bar - 0.05) {
        return `L'ennemi contrôle ${pct(share)} des terres : il a atteint le seuil de victoire (${pct(bar)}).`;
      }
    }
    if (seconds >= 60 * 60 * 2) {
      return "Le temps maximal de la partie est écoulé.";
    }
    return "Le camp adverse a remporté la partie.";
  }

  /** Whether we or a human on our side are still in the game. */
  private squadAlive(): boolean {
    const me = this.game.myPlayer();
    if (me === null) return false;
    if (me.isAlive()) return true;
    const team = me.team();
    return (
      team !== null &&
      this.game
        .players()
        .some(
          (p) =>
            p.type() === PlayerType.Human && p.team() === team && p.isAlive(),
        )
    );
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
        ok = left === 0 && this.squadAlive();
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
        status[i] =
          `${o.targets.length - alive.length}/${o.targets.length} éliminés`;
        const detail = [...this.detail];
        detail[i] = alive.length > 0 ? `Reste : ${alive.join(", ")}` : "";
        this.detail = detail;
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
        this.showBriefing && !this.outcome
          ? this.renderIntro(m)
          : nothing
      }
      ${this.toast ? this.renderToast(this.toast) : nothing}
      ${this.outcome ? nothing : this.renderMissionBar(m)}
    `;
  }

  /** The time gauge: the next "hold" objective's countdown, or the clock. */
  private clock(m: StoryMission): {
    label: string;
    value: string;
    progress: number | null;
  } {
    if (this.game.inSpawnPhase()) {
      return { label: "Déploiement", value: "…", progress: null };
    }
    const i = m.objectives.findIndex(
      (o, k) => o.kind === "survive" && !this.done[k],
    );
    const o = m.objectives[i];
    if (o !== undefined && o.kind === "survive") {
      return {
        label: "Tenir encore",
        value: clockText(Math.max(0, o.minutes * 60 - this.elapsed)),
        progress: Math.min(1, this.elapsed / (o.minutes * 60)),
      };
    }
    return { label: "Durée", value: clockText(this.elapsed), progress: null };
  }

  /** A short gauge label and value per objective. */
  private gauge(o: MissionObjective, i: number): [string, string] {
    switch (o.kind) {
      case "survive":
        return [`Tenir ${o.minutes} min`, this.done[i] ? "✓" : ""];
      case "territory":
        return ["Territoire", `${pct(this.territory)} / ${o.percent} %`];
      case "eliminate":
        return ["Cibles", this.status[i]?.replace(" éliminés", "") ?? ""];
    }
  }

  /**
   * The mission gauges, discreet, on the left edge half-way down (clear of
   * the game's top bar and sidebars): time and each objective. Tapping the
   * header folds it down to the clock.
   */
  private renderMissionBar(m: StoryMission) {
    const clock = this.clock(m);
    const doneCount = this.done.filter(Boolean).length;
    const bar = (v: number, done = false) =>
      html`<div class="h-1 mt-1 overflow-hidden rounded-full bg-white/10">
        <div
          class="h-full rounded-full ${done ? "bg-emerald-400" : "bg-emerald-500/80"}"
          style="width: ${Math.round(Math.min(1, Math.max(0, v)) * 100)}%"
        ></div>
      </div>`;
    if (this.folded) {
      // Folded: just the clock and the objectives count.
      return html`<button
        class="fixed z-[1500] left-[max(4px,env(safe-area-inset-left))] top-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 w-14 py-2 rounded-xl border border-white/10 text-zinc-100 pointer-events-auto"
        style="background: rgba(12,12,14,0.72); backdrop-filter: blur(8px);"
        aria-label="Afficher les objectifs"
        @click=${() => (this.folded = false)}
      >
        <span class="font-mono text-xs font-semibold">${clock.value}</span>
        <span
          class="px-1.5 text-[10px] font-semibold rounded-full ${doneCount === m.objectives.length ? "bg-emerald-500 text-zinc-950" : "bg-white/10"}"
          >${doneCount}/${m.objectives.length}</span
        >
      </button>`;
    }
    return html`
      <div
        class="fixed z-[1500] left-[max(4px,env(safe-area-inset-left))] top-1/2 -translate-y-1/2 w-44 sm:w-52 rounded-xl border border-white/10 text-zinc-100 pointer-events-auto select-none"
        style="background: rgba(12,12,14,0.72); backdrop-filter: blur(8px);"
      >
        <button
          class="flex items-center w-full gap-2 px-2.5 pt-2 pb-1 text-left"
          aria-label="Replier les objectifs"
          @click=${() => (this.folded = true)}
        >
          <span
            class="flex-1 min-w-0 text-[10px] font-semibold tracking-[0.15em] uppercase truncate text-zinc-400"
            >${m.title}</span
          >
          <span class="text-[10px] text-zinc-500">‹</span>
        </button>
        <div class="px-2.5 pb-2 space-y-2">
          <div>
            <div class="flex items-baseline justify-between text-[11px]">
              <span class="text-zinc-400">${clock.label}</span>
              <span class="font-mono font-semibold">${clock.value}</span>
            </div>
            ${clock.progress !== null ? bar(clock.progress) : nothing}
          </div>
          ${m.objectives.map((o, i) => {
            const [label, value] = this.gauge(o, i);
            const done = this.done[i] ?? false;
            return html`<div class="${done ? "opacity-60" : ""}">
              <div class="flex items-baseline justify-between gap-2 text-[11px]">
                <span class="truncate"
                  >${done ? "✓ " : ""}${label}</span
                >
                <span class="font-mono shrink-0 text-zinc-300">${value}</span>
              </div>
              ${bar(done ? 1 : (this.progress[i] ?? 0), done)}
              ${
                this.detail[i] && !done
                  ? html`<div class="mt-0.5 text-[10px] leading-tight text-zinc-500 truncate">
                      ${this.detail[i]}
                    </div>`
                  : nothing
              }
            </div>`;
          })}
          <button
            class="text-[10px] text-zinc-500 hover:text-zinc-300"
            @click=${() => (this.showBriefing = true)}
          >
            Briefing
          </button>
        </div>
      </div>
    `;
  }

  private renderToast(text: string) {
    return html`
      <div
        class="fixed z-[1600] left-1/2 -translate-x-1/2 top-[28%] px-5 py-3 text-center rounded-xl border-2 border-yellow-400 shadow-2xl text-yellow-100 font-bold pointer-events-none"
        style="background: rgba(12,12,14,0.94);"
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
          this.showBriefing = false;
        }}
      >
        <div
          class="max-w-lg max-h-[90vh] overflow-y-auto p-6 text-center rounded-xl border border-white/15 shadow-2xl text-zinc-100"
          style="background: radial-gradient(ellipse at 100% 0%, rgba(16,185,129,0.14), transparent 55%), #0c0c0e;"
        >
          <div class="text-xs tracking-[0.3em] uppercase text-emerald-400">
            ${m.date} · ${m.location}
          </div>
          <h2 class="mt-1 text-3xl font-bold">${m.title}</h2>
          ${
            this.showBriefing
              ? m.briefing.map(
                  (para) =>
                    html`<p class="mt-3 text-left text-zinc-100/90">
                      ${para}
                    </p>`,
                )
              : html`<p class="mt-3 text-zinc-100/90">
                  ${m.briefing[m.briefing.length - 1]}
                </p>`
          }
          <ul class="mt-4 space-y-1 text-left">
            ${m.objectives.map((o) => html`<li>🎯 ${objectiveLabel(o)}</li>`)}
          </ul>
          <p class="mt-4 text-xs text-zinc-400/70">
            Vous commandez ${m.player.displayName}. Votre nation se déploie
            automatiquement à sa position historique.
          </p>
          <button
            class="px-6 py-2 mt-5 font-bold tracking-wider uppercase rounded bg-emerald-500 hover:bg-emerald-400 text-zinc-950"
          >
            Reprendre
          </button>
        </div>
      </div>
    `;
  }

  private renderOutcome(m: StoryMission, o: Outcome) {
    const victory = o.kind === "victory";
    const result = o.kind === "victory" ? o.result : null;
    const st = o.stats;
    const p = loadProgress();
    const rank = rankFor(p.xp);
    const stat = (label: string, value: string) =>
      html`<div class="px-3 py-2 rounded-lg bg-white/5">
        <div class="text-[10px] tracking-wider uppercase text-zinc-500">
          ${label}
        </div>
        <div class="font-mono text-base font-semibold">${value}</div>
      </div>`;
    return html`
      <div
        class="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm pointer-events-auto"
      >
        <div
          class="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-white/10 shadow-2xl text-zinc-100"
          style="background: radial-gradient(ellipse at 100% 0%, ${
            victory ? "rgba(16,185,129,0.16)" : "rgba(239,68,68,0.16)"
          }, transparent 55%), #0c0c0e;"
        >
          <div class="px-6 pt-6 pb-4 border-b border-white/5">
            <div
              class="text-[11px] font-semibold tracking-[0.25em] uppercase ${victory ? "text-emerald-400" : "text-red-400"}"
            >
              ${victory ? "Victoire" : "Défaite"} · ${m.title}
            </div>
            <h2 class="mt-1 text-2xl font-semibold tracking-tight">
              ${victory ? "Mission accomplie" : "Mission échouée"}
            </h2>
            <p class="mt-2 text-sm leading-relaxed text-zinc-300">
              ${o.reason}
            </p>
          </div>
          <div class="p-6 space-y-4">
            <div class="grid grid-cols-2 gap-2">
              ${stat("Durée", clockText(st.seconds))}
              ${stat("Difficulté", DIFFICULTIES[difficultyIndex(this.difficulty)].label)}
              ${stat("Territoire final", pct(st.territory))}
              ${stat("Territoire max", pct(st.peakTerritory))}
              ${stat("Ennemis éliminés", `${st.enemiesDown} / ${st.enemiesTotal}`)}
              ${stat(
                "Objectifs",
                `${st.objectives.filter((x) => x.done).length} / ${st.objectives.length}`,
              )}
            </div>
            <div class="space-y-1">
              ${st.objectives.map(
                (x) =>
                  html`<div class="flex items-start gap-2 text-sm">
                    <span class="${x.done ? "text-emerald-400" : "text-red-400"}"
                      >${x.done ? "✓" : "✗"}</span
                    >
                    <span class="${x.done ? "text-zinc-300" : "text-zinc-400"}"
                      >${x.label}</span
                    >
                  </div>`,
              )}
            </div>
            ${
              victory
                ? html`<p class="text-sm leading-relaxed text-zinc-400">
                    ${m.debrief}
                  </p>`
                : nothing
            }
            ${
              result
                ? html`<div class="space-y-0.5 text-sm">
                    <div class="text-emerald-400">
                      +${result.xpGained} XP
                      ${result.firstVictory ? "" : "(mission rejouée)"}
                    </div>
                    ${
                      result.medal
                        ? html`<div>
                            ${result.medal.icon} Décoré : ${result.medal.name}
                          </div>`
                        : nothing
                    }
                    ${
                      result.rankAfter !== result.rankBefore
                        ? html`<div>Promotion : ${result.rankAfter}</div>`
                        : nothing
                    }
                  </div>`
                : nothing
            }
            <div class="text-xs text-zinc-500">
              Grade : ${rank.current.insignia} ${rank.current.name} ·
              ${p.xp} XP
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2 px-6 pb-6">
            <button
              class="py-3 text-sm font-semibold tracking-wide uppercase rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950"
              @click=${() => this.backToHQ(victory ? null : m.id)}
            >
              ${victory ? "Retour au QG" : "Réessayer"}
            </button>
            <button
              class="py-3 text-sm font-medium rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300"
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
