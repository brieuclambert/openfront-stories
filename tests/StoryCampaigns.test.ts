import fs from "fs";
import path from "path";
import { CAMPAIGNS } from "../src/client/story/Campaigns";

// The map folder of each GameMapType value the campaigns use.
function manifestNations(map: string): Set<string> {
  const file = path.join(
    __dirname,
    "../resources/maps",
    map.toLowerCase().replace(/\s+/g, ""),
    "manifest.json",
  );
  const manifest = JSON.parse(fs.readFileSync(file, "utf8")) as {
    nations: { name: string }[];
    additionalNations?: { name: string }[];
  };
  return new Set(
    [...manifest.nations, ...(manifest.additionalNations ?? [])].map(
      (n) => n.name,
    ),
  );
}

describe("Story campaigns", () => {
  test("the squad operations come first, for the co-op button", () => {
    expect(CAMPAIGNS[0].id).toBe("squad");
    expect(CAMPAIGNS[0].missions.length).toBeGreaterThan(0);
  });

  for (const campaign of CAMPAIGNS) {
    for (const m of campaign.missions) {
      test(`${m.id}: its nations and targets are on the map`, () => {
        const names = manifestNations(m.map);
        expect(names.has(m.player.nation)).toBe(true);
        for (const n of m.nations) expect(names.has(n.name)).toBe(true);
        // Not in the cast twice, and not the nation the players replace.
        const cast = m.nations.map((n) => n.name);
        expect(new Set(cast).size).toBe(cast.length);
        expect(cast).not.toContain(m.player.nation);
        const enemies = m.nations
          .filter((n) => n.team !== m.humanTeam)
          .map((n) => n.displayName ?? n.name);
        for (const o of m.objectives) {
          if (o.kind === "eliminate") {
            for (const t of o.targets) expect(enemies).toContain(t);
          }
        }
      });
    }
  }
});
