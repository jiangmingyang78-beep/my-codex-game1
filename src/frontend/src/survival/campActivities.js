import { createCampCrittersActivity } from "./campCrittersActivity.js";
import { createIceFishingActivity } from "./iceFishingActivity.js";
import { createNightVisitors } from "./nightVisitors.js";

export function createCampActivities(deps) {
  return {
    ...createCampCrittersActivity(deps),
    ...createIceFishingActivity(deps),
    ...createNightVisitors(deps),
  };
}
