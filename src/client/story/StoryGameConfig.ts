/**
 * The game config of a story mission, shared by the solo launch
 * (SinglePlayerModal.startStory) and the co-op lobby (CoopLobby), so both
 * play the same scenario.
 */

import {
  Difficulty,
  GameMapSize,
  GameMode,
  GameType,
} from "@openfront/engine-api/game/GameTypes";
import type { GameConfig } from "@openfront/engine-api/Schemas";
import type { StoryMission } from "./Campaigns";

// Story mode's militias (tribes) by difficulty.
export const STORY_MILITIAS: Record<Difficulty, number> = {
  [Difficulty.Easy]: 0,
  [Difficulty.Medium]: 80,
  [Difficulty.Hard]: 160,
  [Difficulty.Impossible]: 260,
};

export function storyGameConfig(
  mission: StoryMission,
  difficulty: Difficulty,
  gameType: GameType.Singleplayer | GameType.Private,
): GameConfig {
  return {
    gameMap: mission.map,
    gameMapSize: GameMapSize.Normal,
    gameType,
    gameMode: GameMode.Team,
    playerTeams: 2,
    difficulty,
    // Militias hold the land the story's nations don't, more of them the
    // harder the mission (fewer on a small theatre).
    bots: Math.round(STORY_MILITIAS[difficulty] * (mission.militias ?? 1)),
    nations: "default",
    infiniteGold: false,
    donateGold: true,
    donateTroops: true,
    infiniteTroops: false,
    instantBuild: false,
    randomSpawn: false,
    disabledUnits: mission.disabledUnits,
    ...(mission.startingGold !== undefined
      ? { startingGold: mission.startingGold }
      : {}),
    story: {
      humanTeam: mission.humanTeam,
      missionId: mission.id,
      nations: mission.nations.map((n) => ({
        name: n.name,
        team: n.team,
        ...(n.displayName !== undefined ? { displayName: n.displayName } : {}),
      })),
    },
  };
}
