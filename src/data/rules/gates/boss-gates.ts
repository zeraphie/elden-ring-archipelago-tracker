/*! The boss gates follow the Elden Ring apworld 0.2.0's set_rules, Copyright (c) 2026 Bedrock, under its Modified MIT License, in src/data/apworld-licence.txt. */

/**
 * ─ Boss gates ─
 *
 * The rules set_rules puts on bosses, in the base game and the DLC, and on
 * which final boss comes first. They hold because the apworld's
 * soft_logic_enabled is on whenever it generates. Without enemy rando, two
 * areas wait for what helps with their bosses; with it, areas wait for the boss
 * before them. Wherever Rykard and the serpent are fought, their drops wait for
 * the Serpent-Hunter unless the room has the Rykard encounter, and wherever the
 * Invisible Assassin is, its drops wait for Sentry's Torch. Each holds only
 * while its half of the game is on.
 */

import { ARENA_DROPS, ASSASSIN_ID, RYKARD_ID, SERPENT_ID } from "../../bosses/bosses.js";
import { LOCATION_GROUPS } from "../../checks/location-groups.js";
import { isBaseOn, isDlcOn, type RegionGraphOptions } from "../regions/region-graph.js";
import { area, item, location, type Rule } from "../rules.js";

/** The options these rules read, with the apworld's names. */
export interface BossGateOptions extends Pick<
  RegionGraphOptions,
  "enable_dlc" | "dlc_start" | "add_dlc_items"
> {
  readonly enemy_rando: number | boolean;
  readonly rykard_encounter: number | boolean;
  /** 0 for either final boss first, 1 for the base game's first, 2 for the DLC's first. */
  readonly final_boss_order: number;
}

/** slot_data's forceBosses: the boss forced into each arena, both by the game's id. */
export type ForcedBosses = Readonly<Record<string, number>>;

const MORGOTT = "LRC/QB: Morgott's Great Rune - mainboss drop";
// Rykard's drops before enemy rando moves him.
const RYKARD_DROPS = [
  "VM/AP: Rykard's Great Rune - mainboss drop",
  "VM/AP: Remembrance of the Blasphemous - mainboss drop",
];
// The DLC's final boss, and what his defeat leaves behind.
const DLC_FINAL = "EI/DGFS: Remembrance of a God and a Lord - mainboss drop";
const CIRCLET = "EI/GD: Circlet of Light - interact with memory after mainboss";
const BASE_FIRST = 1;
const DLC_FIRST = 2;

// With enemy rando, the base game's areas wait for the boss before them.
const BASE_BOSS_BLOCKS: readonly (readonly [string, Rule])[] = [
  ["Stormveil Castle", location("SV/CT: Talisman Pouch - boss drop")],
  ["Raya Lucaria Academy Main", location("RLA/SC: Memory Stone - boss drop")],
  ["Nokron, Eternal City", location("NR/NEC: Silver Tear Mask - boss drop")],
  ["Deeproot Depths", location("NR/(SA): Gargoyle's Greatsword - boss drop")],
  ["War-Dead Catacombs", location("CL/(WD): Radahn's Great Rune - mainboss drop")],
  // The apworld means this for open world, but its test compares a number to text and always passes.
  [
    "Altus Plateau",
    {
      kind: "any",
      rules: [
        location("RSP/RSPO: Dragon Heart - boss drop"),
        {
          kind: "all",
          rules: [item("Dectus Medallion (Left)"), item("Dectus Medallion (Right)")],
        },
      ],
    },
  ],
  ["Volcano Manor Upper", location("VM/GH: Godskin Stitcher - boss drop")],
  ["Leyndell, Royal Capital Throne", location("LRC/WCR: Talisman Pouch - mainboss drop")],
  ["Divine Tower of East Altus", location(MORGOTT)],
  [
    "Frenzied Flame Proscription",
    {
      kind: "all",
      rules: [location(MORGOTT), location("SSG/FD: Bloodflame Talons - boss drop")],
    },
  ],
  ["Elphael, Brace of the Haligtree", location("MH/HTP: Loretta's War Sickle - boss drop")],
  ["Farum Azula", location("FP/FF: Remembrance of the Fire Giant - mainboss drop")],
  ["Farum Azula Main", location("FA/DTT: Smithing-Stone Miner's Bell Bearing [4] - boss drop")],
  ["Leyndell, Ashen Capital", location("FA/BGB: Remembrance of the Black Blade - mainboss drop")],
  ["Leyndell, Ashen Capital Throne", location("LAC/LCA: Scepter of the All-Knowing - boss drop")],
  ["Erdtree", location("LAC/QB: Remembrance of Hoarah Loux - mainboss drop")],
];

// With enemy rando, the DLC's areas wait for the boss before them.
const DLC_BOSS_BLOCKS: readonly (readonly [string, Rule])[] = [
  ["Jagged Peak Foot", location("GP/(DP): Dragon-Hunter's Great Katana - boss drop")],
  ["Shadow Keep", location("SK/SKMG: Aspects of the Crucible: Thorns - boss drop")],
  ["Scaduview", location("ScV/SKBG: Remembrance of the Wild Boar Rider - mainboss drop")],
  ["Abyssal Woods", location("RR/(DC): Barbed Staff-Spear - boss drop")],
  ["Enir-Ilim", location("ARR/CBME: Remembrance of the Saint of the Bud - mainboss drop")],
];

/** The boss gates on a region's way in, for a room's options, by the region each leads to. */
export function bossGateEntrances(options: BossGateOptions): (readonly [string, Rule])[] {
  const entrances: (readonly [string, Rule])[] = [];
  if (isBaseOn(options)) {
    if (!options.enemy_rando) {
      entrances.push(
        ["Stormveil Start", item("Margit's Shackle")],
        [
          "Mohgwyn Palace",
          { kind: "all", rules: [item("Mohg's Shackle"), item("Purifying Crystal Tear")] },
        ]
      );
    } else {
      entrances.push(...BASE_BOSS_BLOCKS);
    }
    if (isDlcOn(options) && options.final_boss_order === DLC_FIRST) {
      entrances.push(["Erdtree", location(DLC_FINAL)]);
    }
  }
  if (isDlcOn(options) && options.enemy_rando) {
    entrances.push(...DLC_BOSS_BLOCKS);
  }
  return entrances;
}

/**
 * The rules on single drops, by location: the Serpent-Hunter on Rykard's and
 * the serpent's, Sentry's Torch on the Invisible Assassin's, and the Erdtree
 * before the DLC's final boss when the base game's comes first.
 */
export function bossGateLocations(
  options: BossGateOptions,
  forced: ForcedBosses
): (readonly [string, Rule])[] {
  // An arena's drops count while its half of the game is on.
  const isOn = (drop: string): boolean =>
    LOCATION_GROUPS.get(drop)?.groups.includes("DLC") === true
      ? isDlcOn(options)
      : isBaseOn(options);
  // Without enemy rando, each boss is fought in its own arena.
  const dropsOf = (boss: number): readonly string[] =>
    (options.enemy_rando ? dropsWhere(boss, forced) : (ARENA_DROPS.get(boss) ?? [])).filter(isOn);
  const rules: (readonly [string, Rule])[] = [];
  if (!options.rykard_encounter) {
    const serpentHunter = new Set([...dropsOf(RYKARD_ID), ...dropsOf(SERPENT_ID)]);
    if (!options.enemy_rando && isBaseOn(options)) {
      RYKARD_DROPS.forEach((drop) => serpentHunter.add(drop));
    }
    rules.push(...[...serpentHunter].map((drop): [string, Rule] => [drop, item("Serpent-Hunter")]));
  }
  rules.push(...dropsOf(ASSASSIN_ID).map((drop): [string, Rule] => [drop, item("Sentry's Torch")]));
  if (isBaseOn(options) && isDlcOn(options) && options.final_boss_order === BASE_FIRST) {
    rules.push([DLC_FINAL, area("Erdtree")], [CIRCLET, area("Erdtree")]);
  }
  return rules;
}

// What the arena a boss was forced into drops, or nothing when it wasn't forced anywhere.
function dropsWhere(boss: number, forced: ForcedBosses): readonly string[] {
  const arena = Object.entries(forced).find(([, moved]) => moved === boss)?.[0];
  return arena === undefined ? [] : (ARENA_DROPS.get(Number(arena)) ?? []);
}
