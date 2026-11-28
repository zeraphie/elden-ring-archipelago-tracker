import { describe, expect, test } from "bun:test";
import {
  isBaseOn,
  isDlcOn,
  isPurebloodMedalRandomized,
  regionGraph,
  type RegionGraph,
  type RegionGraphOptions,
} from "../../../../src/data/rules/regions/region-graph.js";

const OPTIONS: RegionGraphOptions = {
  world_logic: 0,
  enable_dlc: 0,
  dlc_start: 0,
  add_base_items: 0,
  add_dlc_items: 0,
  dlc_timing: 0,
  missable_location_behavior: 2,
  excluded_location_behavior: 2,
  exclude_locations: [],
};

const PUREBLOOD_MEDAL =
  "LL/(RC): Pureblood Knight's Medal - talk to Varré after invading Magnus in AP and returning the bloodsoaked Lord of Blood's Favor";

// Every region a new game can walk to, following exits.
function reachable(graph: RegionGraph): Set<string> {
  const seen = new Set([graph.start]);
  const todo = [graph.start];
  for (let region = todo.pop(); region !== undefined; region = todo.pop()) {
    for (const next of graph.exits.get(region) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        todo.push(next);
      }
    }
  }
  return seen;
}

// The regions with an exit to this one.
const entered = (graph: RegionGraph, region: string): string[] =>
  [...graph.exits].filter(([, to]) => to.includes(region)).map(([from]) => from);

// slot_data's enable_dlc is on whenever add_dlc_items is, as the apworld turns it on first.
const COMBINATIONS: [string, Partial<RegionGraphOptions>, number][] = [
  ["the base game alone, the DLC off", {}, 116],
  ["the base game, then the DLC", { enable_dlc: 1 }, 161],
  ["a DLC start, the DLC alone", { enable_dlc: 1, dlc_start: 1 }, 46],
  [
    "a DLC start with the base game's items",
    { enable_dlc: 1, dlc_start: 1, add_base_items: 1 },
    161,
  ],
  ["the DLC's items without a DLC start", { enable_dlc: 1, add_dlc_items: 1 }, 161],
];

describe("regionGraph", () => {
  test.each(COMBINATIONS)("%s: every exit leads to one of its regions", (_, options, size) => {
    const graph = regionGraph({ ...OPTIONS, ...options });
    expect(graph.regions.size).toBe(size);
    const strays = [...graph.exits].flatMap(([from, to]) =>
      [from, ...to].filter((region) => !graph.regions.has(region))
    );
    expect(strays).toEqual([]);
  });

  test.each(COMBINATIONS)("%s: every region connects back to the start", (_, options) => {
    const graph = regionGraph({ ...OPTIONS, ...options });
    const seen = reachable(graph);
    expect([...graph.regions].filter((region) => !seen.has(region))).toEqual([]);
  });

  test("a new game starts in Limgrave, or in Gravesite Plain on a DLC start", () => {
    expect(regionGraph(OPTIONS).start).toBe("Limgrave");
    expect(regionGraph({ ...OPTIONS, enable_dlc: 1, dlc_start: 1 }).start).toBe("Gravesite Plain");
    expect(regionGraph({ ...OPTIONS, enable_dlc: 1, dlc_start: 1, add_base_items: 1 }).start).toBe(
      "Gravesite Plain"
    );
  });

  test("a DLC start with the DLC off starts in Limgrave, the base game alone", () => {
    const graph = regionGraph({ ...OPTIONS, dlc_start: 1 });
    expect(graph.start).toBe("Limgrave");
    expect(graph.regions.has("Gravesite Plain")).toBe(false);
  });

  test("the DLC alone has its own Roundtable, off Gravesite Plain", () => {
    const graph = regionGraph({ ...OPTIONS, enable_dlc: 1, dlc_start: 1 });
    expect(graph.exits.get("Gravesite Plain")).toContain("Roundtable Hold DLC Only");
    expect(graph.regions.has("Limgrave")).toBe(false);
  });

  test("a DLC start with the base game's items leads from Gravesite Plain to the Roundtable and Limgrave", () => {
    const graph = regionGraph({ ...OPTIONS, enable_dlc: 1, dlc_start: 1, add_base_items: 1 });
    expect(graph.exits.get("Gravesite Plain")).toEqual(
      expect.arrayContaining(["Roundtable Hold", "Limgrave"])
    );
    expect(graph.regions.has("Roundtable Hold DLC Only")).toBe(false);
    expect(entered(graph, "Gravesite Plain")).toEqual([]);
  });

  test("the DLC's items without a DLC start keep the DLC's regions, entered from Mohgwyn Palace", () => {
    const graph = regionGraph({ ...OPTIONS, enable_dlc: 1, add_dlc_items: 1 });
    expect(graph.start).toBe("Limgrave");
    expect(graph.regions.has("Gravesite Plain")).toBe(true);
    expect(entered(graph, "Gravesite Plain")).toEqual(["Mohgwyn Palace"]);
  });

  test("Mohgwyn Palace is reached from Limgrave, Altus or the Snowfield as dlc_timing says", () => {
    const from = (options: Partial<RegionGraphOptions>): string[] =>
      entered(regionGraph({ ...OPTIONS, ...options }), "Mohgwyn Palace");
    expect(from({ dlc_timing: 0 })).toEqual(["Limgrave"]);
    expect(from({ dlc_timing: 1 })).toEqual(["Altus Plateau"]);
    expect(from({ dlc_timing: 2 })).toEqual(["Consecrated Snowfield"]);
  });

  test("with the base game off, its regions kept for its items, Mohgwyn Palace opens from the Snowfield", () => {
    const graph = regionGraph({
      ...OPTIONS,
      enable_dlc: 1,
      dlc_start: 1,
      add_base_items: 1,
      dlc_timing: 0,
    });
    expect(entered(graph, "Mohgwyn Palace")).toEqual(["Consecrated Snowfield"]);
  });

  test("Mohgwyn Palace waits for the Snowfield while Varré's medal isn't randomized", () => {
    const viaSnowfield = (options: Partial<RegionGraphOptions>): boolean =>
      regionGraph({ ...OPTIONS, ...options })
        .exits.get("Consecrated Snowfield")
        ?.includes("Mohgwyn Palace") ?? false;
    expect(viaSnowfield({ missable_location_behavior: 3 })).toBe(true);
    expect(viaSnowfield({ missable_location_behavior: 2 })).toBe(false);
  });

  test("Varré's medal stays randomized on the exclude list, being important, but for a DLC start with the base game's items", () => {
    const excluded = { excluded_location_behavior: 3, exclude_locations: [PUREBLOOD_MEDAL] };
    const isRandomized = (options: Partial<RegionGraphOptions>): boolean =>
      isPurebloodMedalRandomized({ ...OPTIONS, ...excluded, ...options });
    expect(isRandomized({ enable_dlc: 1, world_logic: 0 })).toBe(true);
    expect(isRandomized({ enable_dlc: 1, world_logic: 1, dlc_timing: 2 })).toBe(true);
    expect(isRandomized({ enable_dlc: 0 })).toBe(true);
    expect(isRandomized({ enable_dlc: 1, dlc_start: 1, add_base_items: 1 })).toBe(false);
  });

  test("the DLC is entered from Mohgwyn Palace after the base game", () => {
    const graph = regionGraph({ ...OPTIONS, enable_dlc: 1, dlc_start: 0 });
    expect(graph.exits.get("Mohgwyn Palace")).toContain("Gravesite Plain");
  });
});

describe("isDlcOn and isBaseOn", () => {
  const CASES: [string, Partial<RegionGraphOptions>, boolean, boolean][] = [
    ["the DLC off", {}, false, true],
    ["the base game, then the DLC", { enable_dlc: 1 }, true, true],
    ["a DLC start, the DLC alone", { enable_dlc: 1, dlc_start: 1 }, true, false],
    [
      "a DLC start with the base game's items",
      { enable_dlc: 1, dlc_start: 1, add_base_items: 1 },
      true,
      false,
    ],
    ["the DLC's items without a DLC start", { enable_dlc: 1, add_dlc_items: 1 }, false, true],
    ["a DLC start with the DLC off", { dlc_start: 1 }, false, true],
  ];

  test.each(CASES)("%s", (_, options, isDlc, isBase) => {
    expect(isDlcOn({ ...OPTIONS, ...options })).toBe(isDlc);
    expect(isBaseOn({ ...OPTIONS, ...options })).toBe(isBase);
  });

  test("the DLC's items count the DLC enabled, as the apworld turns enable_dlc on for them", () => {
    expect(isDlcOn({ ...OPTIONS, add_dlc_items: 1, dlc_start: 1 })).toBe(true);
    expect(isDlcOn({ ...OPTIONS, add_dlc_items: 1 })).toBe(false);
  });
});
