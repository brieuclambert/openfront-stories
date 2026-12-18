/**
 * The story-mode character and their progress, kept in localStorage.
 */

import { CAMPAIGNS, findMission, type StoryMission } from "./Campaigns";

const KEY = "openfront.story.progress.v1";
const ACTIVE_KEY = "openfront.story.activeMission";

export interface MissionRecord {
  completedAt: number;
  bestSeconds: number;
  attempts: number;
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

export const RANKS: { xp: number; name: string; insignia: string }[] = [
  { xp: 0, name: "Sous-lieutenant", insignia: "▫️" },
  { xp: 150, name: "Lieutenant", insignia: "◽" },
  { xp: 400, name: "Capitaine", insignia: "◻️" },
  { xp: 750, name: "Commandant", insignia: "🔸" },
  { xp: 1250, name: "Lieutenant-colonel", insignia: "🔶" },
  { xp: 1900, name: "Colonel", insignia: "🟧" },
  { xp: 2800, name: "Général de brigade", insignia: "⭐" },
  { xp: 4000, name: "Général de division", insignia: "⭐⭐" },
  { xp: 5500, name: "Général d'armée", insignia: "⭐⭐⭐" },
  { xp: 7500, name: "Maréchal", insignia: "🌟" },
];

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
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage full or disabled: progress just isn't kept.
  }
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
  firstVictory: boolean;
  medal: StoryMission["medal"] | null;
  rankBefore: string;
  rankAfter: string;
}

export function recordVictory(
  missionId: string,
  seconds: number,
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
  const xpGained = Math.round(
    base * (1 + branchBonus(p.character?.branch, mission)),
  );
  p.xp += xpGained;
  p.victories += 1;
  const attempts = (p.attempts[missionId] ?? 0) + 1;
  p.attempts[missionId] = attempts;
  p.missions[missionId] = {
    completedAt: Date.now(),
    bestSeconds: prev ? Math.min(prev.bestSeconds, seconds) : seconds,
    attempts,
  };
  let medal: StoryMission["medal"] | null = null;
  if (mission.medal && !p.medals.includes(mission.medal.id)) {
    p.medals.push(mission.medal.id);
    medal = mission.medal;
  }
  saveProgress(p);
  return {
    xpGained,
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

/** The mission being launched, so the game's panel knows it. */
export function setActiveMission(id: string | null): void {
  try {
    if (id === null) sessionStorage.removeItem(ACTIVE_KEY);
    else sessionStorage.setItem(ACTIVE_KEY, id);
  } catch {
    // ignore
  }
}

export function activeMission(): string | null {
  try {
    return sessionStorage.getItem(ACTIVE_KEY);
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
