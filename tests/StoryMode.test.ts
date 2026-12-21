import {
  Cell,
  Difficulty,
  GameMode,
  Nation,
  PlayerInfo,
  PlayerType,
} from "@openfront/engine-api/game/GameTypes";
import type { Nation as ManifestNation } from "@openfront/engine-api/game/MapFiles";
import { StoryConfig, StoryConfigSchema } from "@openfront/engine-api/Schemas";
import {
  nationDifficulty,
  storyTeamOf,
  storyTeamsList,
} from "@openfront/engine-lib/game/Story";
import { WinCheckExecution } from "@openfront/engine/execution/WinCheckExecution";
import {
  createNationsForGame,
  storyNations,
} from "@openfront/engine/game/NationCreation";
import { PseudoRandom } from "@openfront/engine-lib/PseudoRandom";
import type { GameStartInfo } from "@openfront/engine-api/Schemas";
import { playerInfo, setup } from "./util/Setup";

const story: StoryConfig = {
  humanTeam: "Blue",
  nations: [
    { name: "England", displayName: "United Kingdom", team: "Blue" },
    { name: "Germany", displayName: "Reich", team: "Red" },
    { name: "Italy", team: "Red" },
  ],
};

function nation(name: string): Nation {
  return new Nation(
    new Cell(10, 10),
    new PlayerInfo(name, PlayerType.Nation, null, name),
  );
}

describe("Story mode", () => {
  test("a story may name its mission, for every player of a co-op game", () => {
    expect(
      StoryConfigSchema.parse({ ...story, missionId: "ww2-torch" }).missionId,
    ).toBe("ww2-torch");
    expect(StoryConfigSchema.parse(story).missionId).toBeUndefined();
  });

  test("two humans of a co-op game both play on the story's side", async () => {
    const game = await setup(
      "plains",
      { gameMode: GameMode.Team, playerTeams: 2, story },
      [
        playerInfo("host", PlayerType.Human),
        playerInfo("mate", PlayerType.Human),
      ],
      undefined,
      undefined,
      true,
      [nation("Reich")],
    );
    expect(game.player("host").team()).toBe("Blue");
    expect(game.player("mate").team()).toBe("Blue");
    expect(game.player("host").isOnSameTeam(game.player("mate"))).toBe(true);
    expect(game.player("mate").isOnSameTeam(game.player("Reich"))).toBe(false);
  });

  test("teams list puts the humans' side first", () => {
    expect(storyTeamsList(story)).toEqual(["Blue", "Red"]);
  });

  test("a nation's team is found by the name it plays under", () => {
    expect(storyTeamOf(story, "United Kingdom")).toBe("Blue");
    expect(storyTeamOf(story, "Reich")).toBe("Red");
    expect(storyTeamOf(story, "Italy")).toBe("Red");
    // Not in the story: never on the humans' side.
    expect(storyTeamOf(story, "Spain")).toBe("Red");
  });

  test("only the story's nations play, renamed, in its order", () => {
    const manifest: ManifestNation[] = [
      { name: "Italy", coordinates: [1, 1], flag: "it" },
      { name: "Spain", coordinates: [2, 2], flag: "es" },
      { name: "Germany", coordinates: [3, 3], flag: "de" },
      { name: "England", coordinates: [4, 4], flag: "gb-eng" },
    ];
    const nations = storyNations(story.nations, manifest, (n) =>
      nation(n.name),
    );
    expect(nations.map((n) => n.playerInfo.name)).toEqual([
      "United Kingdom",
      "Reich",
      "Italy",
    ]);
  });

  test("humans and nations are put on their story sides", async () => {
    const game = await setup(
      "plains",
      { gameMode: GameMode.Team, playerTeams: 2, story },
      [playerInfo("hero", PlayerType.Human)],
      undefined,
      undefined,
      true,
      [nation("United Kingdom"), nation("Reich"), nation("Italy")],
    );
    expect(game.player("hero").team()).toBe("Blue");
    expect(game.player("United Kingdom").team()).toBe("Blue");
    expect(game.player("Reich").team()).toBe("Red");
    expect(game.player("Italy").team()).toBe("Red");
    expect(
      game.player("hero").isOnSameTeam(game.player("United Kingdom")),
    ).toBe(true);
    expect(game.player("hero").isOnSameTeam(game.player("Reich"))).toBe(false);
    // No team spawn areas: every side starts at its historical positions.
    expect(game.teamSpawnArea("Blue")).toBeUndefined();
  });

  test("the last side standing wins", async () => {
    const game = await setup(
      "plains",
      { gameMode: GameMode.Team, playerTeams: 2, story },
      [playerInfo("hero", PlayerType.Human)],
      undefined,
      undefined,
      true,
      [nation("Reich")],
    );
    const hero = game.player("hero");
    hero.conquer(game.ref(5, 5));
    const win = new WinCheckExecution();
    win.init(game, 0);
    win.tick(10);
    // The Reich holds no land, so it is out: the humans' side has won.
    expect(win.isActive()).toBe(false);
  });

  test("the enemy doesn't win by land, only by wiping the humans out", async () => {
    const game = await setup(
      "plains",
      { gameMode: GameMode.Team, playerTeams: 2, story },
      [playerInfo("hero", PlayerType.Human)],
      undefined,
      undefined,
      true,
      [nation("Reich")],
    );
    game.player("hero").conquer(game.ref(5, 5));
    const reich = game.player("Reich");
    game.forEachTile((t) => {
      if (game.isLand(t) && game.owner(t) !== game.player("hero")) {
        reich.conquer(t);
      }
    });
    const win = new WinCheckExecution();
    win.init(game, 0);
    win.tick(10);
    expect(win.isActive()).toBe(true);
  });

  test("the humans' allied nations play one level up, the enemy doesn't", async () => {
    expect(nationDifficulty(Difficulty.Medium, story, "Blue")).toBe(Difficulty.Hard);
    expect(nationDifficulty(Difficulty.Medium, story, "Red")).toBe(Difficulty.Medium);
    expect(nationDifficulty(Difficulty.Impossible, story, "Blue")).toBe(Difficulty.Impossible);
    expect(nationDifficulty(Difficulty.Medium, undefined, "Blue")).toBe(Difficulty.Medium);

    const game = await setup(
      "plains",
      { gameMode: GameMode.Team, playerTeams: 2, story, difficulty: Difficulty.Medium },
      [playerInfo("hero", PlayerType.Human)],
      undefined,
      undefined,
      true,
      [nation("United Kingdom"), nation("Reich")],
    );
    const uk = game.player("United Kingdom");
    const reich = game.player("Reich");
    const config = game.config();
    expect(config.startManpower(uk.info())).toBeGreaterThan(
      config.startManpower(reich.info()),
    );
    uk.conquer(game.ref(5, 5));
    reich.conquer(game.ref(50, 50));
    expect(config.maxTroops(uk)).toBeGreaterThan(config.maxTroops(reich));
  });

  test("a story may cast a map's additional nations too", () => {
    const gameStart = { config: { story } } as unknown as GameStartInfo;
    const nations = createNationsForGame(
      gameStart,
      [{ name: "England", coordinates: [4, 4], flag: "gb-eng" }],
      [
        { name: "Germany", coordinates: [3, 3], flag: "de" },
        { name: "Italy", coordinates: [1, 1], flag: "it" },
      ],
      1,
      new PseudoRandom(1),
    );
    expect(nations.map((n) => n.playerInfo.name)).toEqual([
      "United Kingdom",
      "Reich",
      "Italy",
    ]);
  });
});
