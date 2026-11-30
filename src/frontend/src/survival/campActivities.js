import {
  CRITTER_GIFT_INTERVAL,
  CRITTER_WORK_TILES,
  createCampCrittersActivity,
} from "./campCrittersActivity.js";
import { createIceFishingActivity } from "./iceFishingActivity.js";
import { OFFER_REACH, createNightVisitors } from "./nightVisitors.js";

export { CRITTER_GIFT_INTERVAL, CRITTER_WORK_TILES, OFFER_REACH };

export function createCampActivities(deps) {
  return {
    ...createCampCrittersActivity(deps),
    ...createIceFishingActivity(deps),
    ...createNightVisitors(deps),
  };
}
