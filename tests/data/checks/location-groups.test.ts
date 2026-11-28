import { describe, expect, test } from "bun:test";
import { LOCATION_GROUPS } from "../../../src/data/checks/location-groups.js";

// The group sizes the apworld 0.2.0's own location_groups() and the loops after its tables give.
const SIZES = {
  DLC: 1286,
  Hidden: 29,
  Rise: 14,
  Blizzard: 29,
  Scarab: 95,
  "Furnace Golem": 16,
  "Out of the Way": 40,
  Drop: 384,
  "Final Boss": 3,
  Dungeon: 635,
  Cave: 210,
  Tunnel: 84,
  Grave: 67,
  Catacombs: 176,
  Gaol: 66,
  Forge: 32,
  "Post Leyndell": 867,
};

describe("LOCATION_GROUPS", () => {
  test("each excludable group is the size the apworld gives it", () => {
    const sizes = Object.fromEntries(
      Object.keys(SIZES).map((group) => [
        group,
        [...LOCATION_GROUPS.values()].filter((facts) => facts.groups.includes(group)).length,
      ])
    );
    expect(sizes).toEqual(SIZES);
  });

  test("an excluded side-dungeon boss drop in Izzy's room is in Dungeon", () => {
    expect(
      LOCATION_GROUPS.get("AP/(AT): Somberstone Miner's Bell Bearing [2] - boss drop")?.groups
    ).toContain("Dungeon");
  });

  test("the two spots generation tops up with know their region", () => {
    expect(LOCATION_GROUPS.get("LG/(SGr): Finger Severer - beside grace")?.region).toBe("Limgrave");
    expect(LOCATION_GROUPS.get("GP/TPC: Scadutree Fragment - by cross")?.region).toBe(
      "Gravesite Plain"
    );
  });
});
