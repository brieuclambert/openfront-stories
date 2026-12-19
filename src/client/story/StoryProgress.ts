/**
 * The story-mode character and their progress, kept in localStorage and,
 * for a Discord-signed-in player, mirrored on the server (ProgressSync.ts).
 */

import { Difficulty } from "@openfront/engine-api/game/GameTypes";
import { CAMPAIGNS, findMission, type StoryMission } from "./Campaigns";
import { markSynced, pullProgress, pushProgress } from "./ProgressSync";

const KEY = "openfront.story.progress.v1";
const ACTIVE_KEY = "openfront.story.activeMission";

export interface MissionRecord {
  completedAt: number;
  bestSeconds: number;
  attempts: number;
  /** The hardest difficulty it was won at. */
  bestDifficulty?: Difficulty;
}

export interface StoryProgress {
  character: {
    name: string;
    /** Emoji portrait. */
    portrait: string;
    branch: StoryBranch;
  } | null;
  xp: number;
  missions: Record<string, MissionRecord>;
  attempts: Record<string, number>;
  medals: string[];
  victories: number;
  defeats: number;
}

export type StoryBranch = "army" | "navy" | "air";

export const BRANCHES: Record<StoryBranch, { label: string; icon: string; perk: string }> = {
  army: {
    label: "Armée de terre",
    icon: "🪖",
    perk: "+10 % d'XP sur les missions d'élimination",
  },
  navy: {
    label: "Marine",
    icon: "⚓",
    perk: "+10 % d'XP sur les missions de débarquement et de défense côtière",
  },
  air: {
    label: "Aviation",
    icon: "✈️",
    perk: "+10 % d'XP sur les missions de survie",
  },
};

export const PORTRAITS = ["🧑‍✈️", "👨‍✈️", "👩‍✈️", "💂", "🕵️", "🧔", "👩‍🦰", "👨‍🦳"];

export const RANKS: {
  xp: number;
  name: string;
  abbr: string;
  insignia: string;
}[] = [
  { xp: 0, name: "Sous-lieutenant", abbr: "S/Lt", insignia: "▫️" },
  { xp: 150, name: "Lieutenant", abbr: "Lt", insignia: "◽" },
  { xp: 400, name: "Capitaine", abbr: "Cne", insignia: "◻️" },
  { xp: 750, name: "Commandant", abbr: "Cdt", insignia: "🔸" },
  { xp: 1250, name: "Lieutenant-colonel", abbr: "Lcl", insignia: "🔶" },
  { xp: 1900, name: "Colonel", abbr: "Col", insignia: "🟧" },
  { xp: 2800, name: "Général de brigade", abbr: "Gal", insignia: "⭐" },
  { xp: 4000, name: "Général de division", abbr: "Gal", insignia: "⭐⭐" },
  { xp: 5500, name: "Général d'armée", abbr: "Gal", insignia: "⭐⭐⭐" },
  { xp: 7500, name: "Maréchal", abbr: "Mal", insignia: "🌟" },
];

/** The difficulty levels, easiest first, with their XP multiplier. */
export const DIFFICULTIES: {
  difficulty: Difficulty;
  label: string;
  xp: number;
  hint: string;
}[] = [
  {
    difficulty: Difficulty.Easy,
    label: "Recrue",
    xp: 0.6,
    hint: "Ennemis passifs, pour découvrir l'histoire.",
  },
  {
    difficulty: Difficulty.Medium,
    label: "Vétéran",
    xp: 1,
    hint: "L'ennemi attaque et s'organise.",
  },
  {
    difficulty: Difficulty.Hard,
    label: "Élite",
    xp: 1.5,
    hint: "IA agressive, alliances et contre-attaques.",
  },
  {
    difficulty: Difficulty.Impossible,
    label: "Légende",
    xp: 2.2,
    hint: "L'Histoire ne pardonne pas.",
  },
];

export function difficultyIndex(d: Difficulty): number {
  return Math.max(
    0,
    DIFFICULTIES.findIndex((x) => x.difficulty === d),
  );
}

/** The name a mission is played under: rank abbreviation and officer name. */
export function officerUsername(p: StoryProgress): string | null {
  if (p.character === null) return null;
  return `${rankFor(p.xp).current.abbr} ${p.character.name}`.slice(0, 20);
}

function empty(): StoryProgress {
  return {
    character: null,
    xp: 0,
    missions: {},
    attempts: {},
    medals: [],
    victories: 0,
    defeats: 0,
  };
}

export function loadProgress(): StoryProgress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return empty();
    return { ...empty(), ...(JSON.parse(raw) as Partial<StoryProgress>) };
  } catch {
    return empty();
  }
}

export function saveProgress(p: StoryProgress): void {
  const json = JSON.stringify(p);
  try {
    localStorage.setItem(KEY, json);
  } catch {
    // Storage full or disabled: progress just isn't kept here.
  }
  pushProgress(json);
}

/**
 * Two copies of the progress (this device's and the server's) merged: every
 * mission won on either, the better record of each, the most XP and medals.
 */
export function mergeProgress(a: StoryProgress, b: StoryProgress): StoryProgress {
  const missions: Record<string, MissionRecord> = { ...a.missions };
  for (const [id, r] of Object.entries(b.missions)) {
    const mine = missions[id];
    missions[id] =
      mine === undefined
        ? r
        : {
            completedAt: Math.min(mine.completedAt, r.completedAt),
            bestSeconds: Math.min(mine.bestSeconds, r.bestSeconds),
            attempts: Math.max(mine.attempts, r.attempts),
            ...((mine.bestDifficulty ?? r.bestDifficulty) !== undefined
              ? {
                  bestDifficulty:
                    difficultyIndex(mine.bestDifficulty ?? Difficulty.Easy) >=
                    difficultyIndex(r.bestDifficulty ?? Difficulty.Easy)
                      ? (mine.bestDifficulty ?? r.bestDifficulty)
                      : (r.bestDifficulty ?? mine.bestDifficulty),
                }
              : {}),
          };
  }
  const attempts: Record<string, number> = { ...a.attempts };
  for (const [id, n] of Object.entries(b.attempts)) {
    attempts[id] = Math.max(attempts[id] ?? 0, n);
  }
  return {
    character: a.xp >= b.xp ? (a.character ?? b.character) : (b.character ?? a.character),
    xp: Math.max(a.xp, b.xp),
    missions,
    attempts,
    medals: [...new Set([...a.medals, ...b.medals])],
    victories: Math.max(a.victories, b.victories),
    defeats: Math.max(a.defeats, b.defeats),
  };
}

/**
 * Brings this device's progress and the server's together (signed in only).
 * True when this device's copy changed.
 */
export async function syncProgress(): Promise<boolean> {
  const remote = await pullProgress();
  if (remote === undefined) return false;
  const local = loadProgress();
  const merged =
    remote !== null && typeof remote === "object"
      ? mergeProgress(local, { ...empty(), ...(remote as Partial<StoryProgress>) })
      : local;
  const changed = JSON.stringify(merged) !== JSON.stringify(local);
  markSynced();
  // Saving also sends the merged copy back to the server.
  if (changed || remote === null) saveProgress(merged);
  return changed;
}

export function resetProgress(): void {
  localStorage.removeItem(KEY);
}

export function rankFor(xp: number): {
  current: (typeof RANKS)[number];
  next: (typeof RANKS)[number] | null;
  progress: number;
} {
  let i = 0;
  while (i + 1 < RANKS.length && RANKS[i + 1].xp <= xp) i++;
  const current = RANKS[i];
  const next = RANKS[i + 1] ?? null;
  const progress =
    next === null ? 1 : (xp - current.xp) / (next.xp - current.xp);
  return { current, next, progress };
}

/** A mission is open once the one before it in its campaign is won. */
export function isUnlocked(p: StoryProgress, missionId: string): boolean {
  const found = findMission(missionId);
  if (found === null) return false;
  if (found.index === 0) return true;
  const prev = found.campaign.missions[found.index - 1];
  return p.missions[prev.id] !== undefined;
}

export function campaignDone(p: StoryProgress, campaignId: string): number {
  const c = CAMPAIGNS.find((c) => c.id === campaignId);
  if (!c) return 0;
  return c.missions.filter((m) => p.missions[m.id] !== undefined).length;
}

function branchBonus(branch: StoryBranch | undefined, m: StoryMission): number {
  if (branch === undefined) return 0;
  const kinds = m.objectives.map((o) => o.kind);
  const naval = /débarqu|Torch|Chromite|Jour J|Pusan|Angleterre|Marines/i.test(
    `${m.title} ${m.briefing.join(" ")}`,
  );
  if (branch === "army" && kinds.includes("eliminate")) return 0.1;
  if (branch === "air" && kinds.includes("survive")) return 0.1;
  if (branch === "navy" && naval) return 0.1;
  return 0;
}

export interface MissionResult {
  xpGained: number;
  difficultyLabel: string;
  firstVictory: boolean;
  medal: StoryMission["medal"] | null;
  rankBefore: string;
  rankAfter: string;
}

export function recordVictory(
  missionId: string,
  seconds: number,
  difficulty: Difficulty,
): MissionResult | null {
  const found = findMission(missionId);
  if (found === null) return null;
  const { mission } = found;
  const p = loadProgress();
  const rankBefore = rankFor(p.xp).current.name;
  const prev = p.missions[missionId];
  const firstVictory = prev === undefined;
  // A replay is worth a quarter of the XP.
  const base = firstVictory ? mission.xp : Math.round(mission.xp / 4);
  const level = DIFFICULTIES[difficultyIndex(difficulty)];
  const xpGained = Math.round(
    base * level.xp * (1 + branchBonus(p.character?.branch, mission)),
  );
  p.xp += xpGained;
  p.victories += 1;
  const attempts = (p.attempts[missionId] ?? 0) + 1;
  p.attempts[missionId] = attempts;
  p.missions[missionId] = {
    completedAt: Date.now(),
    bestSeconds: prev ? Math.min(prev.bestSeconds, seconds) : seconds,
    attempts,
    bestDifficulty:
      prev?.bestDifficulty !== undefined &&
      difficultyIndex(prev.bestDifficulty) > difficultyIndex(difficulty)
        ? prev.bestDifficulty
        : difficulty,
  };
  let medal: StoryMission["medal"] | null = null;
  if (mission.medal && !p.medals.includes(mission.medal.id)) {
    p.medals.push(mission.medal.id);
    medal = mission.medal;
  }
  saveProgress(p);
  return {
    xpGained,
    difficultyLabel: level.label,
    firstVictory,
    medal,
    rankBefore,
    rankAfter: rankFor(p.xp).current.name,
  };
}

export function recordDefeat(missionId: string): void {
  const p = loadProgress();
  p.defeats += 1;
  p.attempts[missionId] = (p.attempts[missionId] ?? 0) + 1;
  saveProgress(p);
}

/** The mission being launched and its difficulty, for the game's panel. */
export function setActiveMission(
  id: string | null,
  difficulty?: Difficulty,
): void {
  try {
    if (id === null) {
      sessionStorage.removeItem(ACTIVE_KEY);
    } else {
      sessionStorage.setItem(
        ACTIVE_KEY,
        JSON.stringify({ id, difficulty: difficulty ?? null }),
      );
    }
  } catch {
    // ignore
  }
}

export function activeMission(): {
  id: string;
  difficulty: Difficulty | null;
} | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_KEY);
    if (raw === null) return null;
    const v = JSON.parse(raw) as { id?: unknown; difficulty?: unknown };
    if (typeof v.id !== "string") return null;
    const d = Object.values(Difficulty).find((x) => x === v.difficulty);
    return { id: v.id, difficulty: d ?? null };
  } catch {
    return null;
  }
}

/** Every medal a mission can award, by id. */
export function allMedals(): { id: string; name: string; icon: string; mission: string }[] {
  return CAMPAIGNS.flatMap((c) =>
    c.missions.flatMap((m) =>
      m.medal ? [{ ...m.medal, mission: m.title }] : [],
    ),
  );
}
