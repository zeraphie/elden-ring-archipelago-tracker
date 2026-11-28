/**
 * ─ Key checks ─
 *
 * A room's key checks, the spots that can hold a key item, rebuilt from its
 * slot_data and its checks' names. slot_data carries the host's choices, not
 * the apworld's final priority set, so this does what the apworld does: it
 * keeps the priority spots that are in the room, can't be missed and aren't on
 * the exclude list, adds the spots generation tops up and duplicates, and adds
 * the vanilla spots an option pins a key item to.
 * Exact for a solo room and a multiworld alike: the apworld no longer trims a
 * multiworld's set at random.
 */

import { isBaseOn } from "../rules/regions/region-graph.js";
import { LOCATION_GROUPS, type LocationGroups } from "./location-groups.js";

/** The options rebuilding a room's key checks reads from its slot_data, with the apworld's names. */
export interface KeyCheckOptions {
  readonly priority_location_groups: readonly string[];
  readonly exclude_locations: readonly string[];
  /** 0 for region lock. */
  readonly world_logic: number;
  readonly enable_dlc: number | boolean;
  /** 1 when the run starts in the DLC. */
  readonly dlc_start: number;
  /** 2 for "do not randomize". */
  readonly crafting_kit_option: number;
  /** 2 for "do not randomize". */
  readonly physick_flask_option: number;
}

/** What rebuilding a room's key checks reads from its Elden Ring slot_data, with its checks' names from the data package. */
export interface KeyCheckSlotData {
  readonly options: KeyCheckOptions;
  /** Every check in the room, by location id. */
  readonly locationIdsToName: Readonly<Record<string, string>>;
  /** The generator's extra copies of priority spots, each to the spot it copies. */
  readonly duplicatedLocations?: Readonly<Record<string, string>>;
}

// The priority spots generation adds when a region the run starts in has none.
const LIMGRAVE_TOP_UP = "LG/(SGr): Finger Severer - beside grace";
const GRAVESITE_TOP_UP = "GP/TPC: Scadutree Fragment - by cross";
// The spots "do not randomize" leaves the Crafting Kit and the Physick Flask on,
// in the base game and among the DLC's Twin Maiden Husks.
const DO_NOT_RANDOMIZE = 2;
const CRAFTING_KIT_SPOTS = [
  "LG/(CE): Crafting Kit - Kalé Shop",
  "RH/DLC: Dagger - Twin maiden shop",
];
const PHYSICK_SPOTS = [
  "LG/(TCM): Flask of Wondrous Physick - in basin or at RH after 2 great runes",
  "RH/DLC: Longsword - Twin maiden shop",
];

/** The apworld's final priority set for a room, by location name: what generation printed as its priority locations. */
export function prioritySpots(
  slot: KeyCheckSlotData,
  groups: ReadonlyMap<string, LocationGroups> = LOCATION_GROUPS
): Set<string> {
  const { options } = slot;
  const room = new Set(Object.values(slot.locationIdsToName));
  const excluded = new Set(options.exclude_locations);
  const spots = new Set(
    options.priority_location_groups.filter(
      (name) => room.has(name) && groups.get(name)?.isMissable !== true && !excluded.has(name)
    )
  );
  if (options.world_logic === 0) {
    // The region a run starts in gets a spot when it has none: Limgrave with the
    // base game on, Gravesite Plain with it off.
    const hasSpotIn = (region: string): boolean =>
      [...spots].some((name) => groups.get(name)?.region === region);
    if (isBaseOn(options)) {
      if (!hasSpotIn("Limgrave")) {
        spots.add(LIMGRAVE_TOP_UP);
      }
    } else if (!hasSpotIn("Gravesite Plain")) {
      spots.add(GRAVESITE_TOP_UP);
    }
  }
  for (const copy of Object.keys(slot.duplicatedLocations ?? {})) {
    spots.add(copy);
  }
  return spots;
}

/** A room's key checks, by location id: its priority spots, and the vanilla spots its options pin a key item to. */
export function keyChecks(
  slot: KeyCheckSlotData,
  groups: ReadonlyMap<string, LocationGroups> = LOCATION_GROUPS
): Set<number> {
  const { options } = slot;
  const names = prioritySpots(slot, groups);
  if (options.crafting_kit_option === DO_NOT_RANDOMIZE) {
    CRAFTING_KIT_SPOTS.forEach((name) => names.add(name));
  }
  if (options.physick_flask_option === DO_NOT_RANDOMIZE) {
    PHYSICK_SPOTS.forEach((name) => names.add(name));
  }
  const ids = new Set<number>();
  for (const [id, name] of Object.entries(slot.locationIdsToName)) {
    if (names.has(name)) {
      ids.add(Number(id));
    }
  }
  return ids;
}
