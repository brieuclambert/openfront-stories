import type { Team } from "@openfront/engine-api/game/GameTypes";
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
