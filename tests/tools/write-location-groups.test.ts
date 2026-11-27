import { describe, expect, test } from "bun:test";
import {
  EXCLUDABLE_GROUPS,
  locationFactsFrom,
  locationGroupsModule,
} from "../../tools/write-location-groups.js";

// A small region_names.py and locations.py in the apworld's own shape: Limgrave, its
// dungeons, then 21 more base tables, so the Post Leyndell range (the last 21 base tables
// and the first DLC one) is real and leaves the dungeons out.
const DUNGEONS = [
  "Coastal Cave",
  "Sellia Hideaway",
  "Limgrave Tunnels",
  "Fringefolk Hero's Grave",
  "Charo's Hidden Grave",
  "Stormfoot Catacombs",
  "Auriza Side Tomb",
];
const LATE = [...Array.from({ length: 20 }, (_, i) => `Late ${i + 1}`), "Late 21"];
const DLC = ["Gravesite Plain", "Belurat"];
const DLC_DUNGEONS = ["Belurat Gaol", "Ruined Forge Lava Intake"];
const listed = (tables: readonly string[]): string =>
  tables.map((table) => `    "${table}",`).join("\n");
const regionNames = (base: readonly string[], dlc: readonly string[]): string => `
region_order = [
    # Limgrave
${listed(base)}
]

region_order_dlc = [
    #DLC
${listed(dlc)}
]
`;
const REGION_NAMES = regionNames(["Limgrave", ...DUNGEONS, ...LATE], [...DLC, ...DLC_DUNGEONS]);
const SOURCE = `
location_tables: Dict[str, List[ERLocationData]] = {
    "Limgrave": [
        ERLocationData("LG/(SGr): Finger Severer - beside grace", "Finger Severer"),
        ERLocationData("LG/A: Pot Item - in a hanging pot", "Pot Item", hangingpot=True),
        ERLocationData("LG/A: Rise Item - top of rise", "Rise Item", rise=True),
        ERLocationData("LG/A: Scarab Item - scarab", "Scarab Item", scarab=True, exclusive=True),
        ERLocationData("LG/A: An Event", None),
        # ERLocationData("LG/A: Cut - commented out", "Cut"),
        ERLocationData("LG/A: Flagged Drop - flagged", "Flagged Drop", drop=True),
        ERLocationData("LG/A: Knight Item - enemy drop", "Knight Item"),
        ERLocationData("LG/A: Npc Item - hostile npc drop", "Npc Item"),
        ERLocationData("LG/A: Invader Item - invader drop", "Invader Item"),
        ERLocationData("LG/A: Boss Item - boss drop", "Boss Item"),
    ],
    "Coastal Cave": [
        ERLocationData("LG/CC: Cave Item - in cave", "Cave Item"),
        ERLocationData("LG/CC: Path Boss - critical path", "Path Boss", criticalpath=True),
    ],
    "Sellia Hideaway": [
        ERLocationData("CL/SH: Hideaway Item - in hideaway", "Hideaway Item"),
    ],
    "Limgrave Tunnels": [
        ERLocationData("LG/LT: Tunnel Item - in tunnel", "Tunnel Item"),
    ],
    "Fringefolk Hero's Grave": [
        ERLocationData("LG/FHG: Grave Item - in grave", "Grave Item"),
    ],
    "Charo's Hidden Grave": [
        ERLocationData("CHG: Charo Item - by the grave", "Charo Item"),
    ],
    "Stormfoot Catacombs": [
        ERLocationData("LG/SC: Catacombs Item - in catacombs", "Catacombs Item"),
    ],
    "Auriza Side Tomb": [
        ERLocationData("AP/AST: Tomb Item - in tomb", "Tomb Item"),
    ],
    "Unlisted Cave": [
        ERLocationData("UC: Unlisted Item - in a cave out of the order", "Unlisted Item"),
    ],
    "Late 1": [
        ERLocationData("CS/A: Snow Item - in blizzard", "Snow Item", blizzard=True, missable=True),
    ],
    "Late 21": [
        ERLocationData("ET: Final Item - mainboss drop", "Final Item", end=True),
    ],
    "Leyndell, Royal Capital": [
        ERLocationData("LRC/A: Capital Item - in the capital", "Capital Item"),
    ],
    "Gravesite Plain": [
        ERLocationData("GP/TPC: Scadutree Fragment - by cross", "Scadutree Fragment", fragment=True),
    ],
    "Belurat": [
        ERLocationData("BTS/A: DLC Scarab - scarab", "DLC Scarab", scarab=True),
        ERLocationData("EI/A: DLC Final Item - mainboss drop", "DLC Final Item", dlc_end=True),
    ],
    "Belurat Gaol": [
        ERLocationData("BG: Gaol Item - in gaol", "Gaol Item"),
    ],
    "Ruined Forge Lava Intake": [
        ERLocationData("RFLI: Forge Item - in forge", "Forge Item"),
    ],
    "Roundtable Hold DLC Only": [
        ERLocationData("RH/DLC: Shop Item - Twin maiden shop", "Shop Item"),
    ],
}
`;

describe("locationFactsFrom", () => {
  const facts = new Map(locationFactsFrom(SOURCE, REGION_NAMES).map((fact) => [fact.name, fact]));
  const groupsOf = (name: string): readonly string[] | undefined => facts.get(name)?.groups;

  test("reads every location but events and commented-out lines", () => {
    expect(facts.size).toBe(27);
    expect(facts.has("LG/A: An Event")).toBe(false);
    expect(facts.has("LG/A: Cut - commented out")).toBe(false);
  });

  test("a hanging pot is hidden, and an exclusive spot missable", () => {
    expect(facts.get("LG/A: Pot Item - in a hanging pot")?.groups).toEqual(["Hidden"]);
    expect(facts.get("LG/A: Scarab Item - scarab")?.isMissable).toBe(true);
  });

  test("a rise's spot is in the Rise group", () => {
    expect(facts.get("LG/A: Rise Item - top of rise")?.groups).toEqual(["Rise"]);
  });

  test("stops when the regions aren't there, rather than reading every spot as Post Leyndell", () => {
    expect(() => locationFactsFrom(SOURCE, SOURCE)).toThrow();
  });

  test("a dungeon's spots are Dungeon and its kind, except on the critical path", () => {
    expect(groupsOf("LG/CC: Cave Item - in cave")).toEqual(["Dungeon", "Cave"]);
    expect(groupsOf("LG/CC: Path Boss - critical path")).toEqual([]);
  });

  test("each kind of dungeon is read from its table's name, as the apworld reads it", () => {
    expect(groupsOf("CL/SH: Hideaway Item - in hideaway")).toEqual(["Dungeon", "Cave"]);
    expect(groupsOf("LG/LT: Tunnel Item - in tunnel")).toEqual(["Dungeon", "Tunnel"]);
    expect(groupsOf("LG/FHG: Grave Item - in grave")).toEqual(["Dungeon", "Grave"]);
    expect(groupsOf("LG/SC: Catacombs Item - in catacombs")).toEqual(["Dungeon", "Catacombs"]);
    expect(groupsOf("AP/AST: Tomb Item - in tomb")).toEqual(["Dungeon", "Catacombs"]);
    expect(groupsOf("BG: Gaol Item - in gaol")).toEqual(["DLC", "Dungeon", "Gaol"]);
    expect(groupsOf("RFLI: Forge Item - in forge")).toEqual(["DLC", "Dungeon", "Forge"]);
  });

  test("Charo's Hidden Grave isn't a dungeon, and nor is a table outside the region order", () => {
    expect(groupsOf("CHG: Charo Item - by the grave")).toEqual([]);
    expect(groupsOf("UC: Unlisted Item - in a cave out of the order")).toEqual([]);
  });

  test("stops when no table in the region order is a dungeon", () => {
    expect(() => locationFactsFrom(SOURCE, regionNames(["Limgrave", ...LATE], DLC))).toThrow();
  });

  test("a spot is a Drop by its flag, or by an enemy, hostile NPC or invader drop in its name", () => {
    expect(groupsOf("LG/A: Flagged Drop - flagged")).toEqual(["Drop"]);
    expect(groupsOf("LG/A: Knight Item - enemy drop")).toEqual(["Drop"]);
    expect(groupsOf("LG/A: Npc Item - hostile npc drop")).toEqual(["Drop"]);
    expect(groupsOf("LG/A: Invader Item - invader drop")).toEqual(["Drop"]);
    expect(groupsOf("LG/A: Boss Item - boss drop")).toEqual([]);
  });

  test("the base game's and the DLC's ends are both Final Boss", () => {
    expect(groupsOf("ET: Final Item - mainboss drop")).toContain("Final Boss");
    expect(groupsOf("EI/A: DLC Final Item - mainboss drop")).toContain("Final Boss");
  });

  test("every group a spot is given is one a host can exclude by, but DLC", () => {
    const excludable = new Set<string>(EXCLUDABLE_GROUPS);
    const given = new Set([...facts.values()].flatMap((fact) => fact.groups));
    expect([...given].filter((group) => !excludable.has(group))).toEqual(["DLC"]);
    expect(excludable.has("DLC")).toBe(false);
  });

  test("Post Leyndell runs over the last 21 base tables and the first DLC one", () => {
    expect(facts.get("LG/(SGr): Finger Severer - beside grace")?.groups).toEqual([]);
    expect(facts.get("CS/A: Snow Item - in blizzard")?.groups).toEqual([
      "Blizzard",
      "Post Leyndell",
    ]);
    expect(facts.get("GP/TPC: Scadutree Fragment - by cross")?.groups).toEqual([
      "DLC",
      "Post Leyndell",
    ]);
    expect(facts.get("BTS/A: DLC Scarab - scarab")?.groups).toEqual(["DLC"]);
  });

  test("the DLC's Roundtable merchants are DLC, valued as Gravesite Plain", () => {
    expect(facts.get("RH/DLC: Shop Item - Twin maiden shop")?.groups).toEqual([
      "DLC",
      "Post Leyndell",
    ]);
  });

  test("a DLC scarab isn't in the base game's Scarab group", () => {
    expect(facts.get("LG/A: Scarab Item - scarab")?.groups).toEqual(["Scarab"]);
    expect(facts.get("BTS/A: DLC Scarab - scarab")?.groups).not.toContain("Scarab");
  });

  test("every spot in the Royal Capital's own table counts as missable", () => {
    expect(facts.get("LRC/A: Capital Item - in the capital")?.isMissable).toBe(true);
  });

  test("a spot carries the keywords its entry sets to True, and whether it's the DLC's", () => {
    expect([...(facts.get("LG/A: Scarab Item - scarab")?.flags ?? [])]).toEqual([
      "scarab",
      "exclusive",
    ]);
    expect(facts.get("LG/A: Scarab Item - scarab")?.isDlc).toBe(false);
    expect(facts.get("BTS/A: DLC Scarab - scarab")?.isDlc).toBe(true);
    expect(facts.get("RH/DLC: Shop Item - Twin maiden shop")?.isDlc).toBe(true);
  });
});

describe("locationGroupsModule", () => {
  const module = locationGroupsModule(locationFactsFrom(SOURCE, REGION_NAMES));

  test("lists every location with the table it's in as its region", () => {
    expect(module).toContain(
      '["LG/(SGr): Finger Severer - beside grace", { groups: [], region: "Limgrave" }]'
    );
    expect(module).toContain(
      '["LG/CC: Path Boss - critical path", { groups: [], region: "Coastal Cave" }]'
    );
    expect(module).toContain(
      '["CS/A: Snow Item - in blizzard", { groups: ["Blizzard","Post Leyndell"], isMissable: true, region: "Late 1" }]'
    );
  });
});
