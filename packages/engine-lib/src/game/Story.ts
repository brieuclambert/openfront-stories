import { Difficulty, type Team } from "@openfront/engine-api/game/GameTypes";
import type { StoryConfig } from "@openfront/engine-api/Schemas";

/**
 * The teams of a story game (StoryConfigSchema): the humans' side first,
 * then every other side in the order the story's nations name them.
 */
export function storyTeamsList(story: StoryConfig): Team[] {
  const teams: Team[] = [story.humanTeam];
  for (const n of story.nations) {
    if (!teams.includes(n.team)) teams.push(n.team);
  }
  return teams;
}

/**
 * The team of the story nation playing as `name` (its displayName, or its
 * manifest name when it has none). A name the story doesn't list is on the
 * first side that isn't the humans', so it never fights for them.
 */
export function storyTeamOf(story: StoryConfig, name: string): Team {
  const nation = story.nations.find((n) => (n.displayName ?? n.name) === name);
  if (nation !== undefined) return nation.team;
  return (
    storyTeamsList(story).find((t) => t !== story.humanTeam) ?? story.humanTeam
  );
}

const ONE_LEVEL_UP: Record<Difficulty, Difficulty> = {
  [Difficulty.Easy]: Difficulty.Medium,
  [Difficulty.Medium]: Difficulty.Hard,
  [Difficulty.Hard]: Difficulty.Impossible,
  [Difficulty.Impossible]: Difficulty.Impossible,
};

/**
 * The difficulty a nation's troops follow: in a story, the nations on the
 * humans' side play one level above the game's, so they hold their ground
 * against the (more numerous) enemy instead of melting first.
 */
export function nationDifficulty(
  difficulty: Difficulty,
  story: StoryConfig | undefined,
  team: Team | null,
): Difficulty {
  if (story === undefined || team !== story.humanTeam) return difficulty;
  return ONE_LEVEL_UP[difficulty];
}
