import { Difficulty } from "@openfront/engine-api/game/GameTypes";
import {
  mergeProgress,
  type StoryProgress,
} from "../../src/client/story/StoryProgress";

const base: StoryProgress = {
  character: null,
  xp: 0,
  missions: {},
  attempts: {},
  medals: [],
  victories: 0,
  defeats: 0,
};

describe("Story progress merge (two devices)", () => {
  test("keeps every mission won on either, and the better record", () => {
    const phone: StoryProgress = {
      ...base,
      character: { name: "Briox", portrait: "💂", branch: "army" },
      xp: 300,
      missions: {
        a: { completedAt: 10, bestSeconds: 500, attempts: 2 },
      },
      medals: ["m1"],
      victories: 1,
    };
    const laptop: StoryProgress = {
      ...base,
      xp: 450,
      missions: {
        a: {
          completedAt: 20,
          bestSeconds: 400,
          attempts: 1,
          bestDifficulty: Difficulty.Hard,
        },
        b: { completedAt: 30, bestSeconds: 700, attempts: 1 },
      },
      medals: ["m1", "m2"],
      victories: 2,
      defeats: 1,
    };
    const merged = mergeProgress(phone, laptop);
    expect(merged.xp).toBe(450);
    expect(Object.keys(merged.missions).sort()).toEqual(["a", "b"]);
    expect(merged.missions.a.bestSeconds).toBe(400);
    expect(merged.missions.a.attempts).toBe(2);
    expect(merged.missions.a.bestDifficulty).toBe(Difficulty.Hard);
    expect(merged.medals).toEqual(["m1", "m2"]);
    expect(merged.victories).toBe(2);
    expect(merged.defeats).toBe(1);
    // The laptop has no officer yet: the phone's is kept.
    expect(merged.character?.name).toBe("Briox");
  });
});
