import { bayWolfStop } from "../sim/backbay";
import {
  type CavernDestination,
  cavernDestinations,
  shoreGates,
} from "../sim/cavern";
import {
  cavernClosingDay,
  entranceForecast,
  tideMayChangeDuringWalk,
} from "../sim/guidance";
import { localShoal } from "../sim/shore";
import type { ForestState, Point } from "../sim/state";
import { distance } from "../sim/terrain";
import {
  type Layer,
  type Shore,
  exposed,
  geography,
  shores,
  waterDay,
  waterLayer,
} from "../sim/waterState";
import { ForestFieldNotes } from "./ForestFieldNotes";
import type { ForestSession } from "./session";
import { timeOfDay } from "./timeOfDay";

const { bay, habitat, shore } = geography;
const shoalSites = shores.map((side) => ({
  ...shore[side].bank,
  name: shore[side].name,
  side,
}));
const riverSites = [
  bay.fork,
  ...Object.values(bay.sites),
  habitat.north,
  habitat.south,
  habitat.source,
  habitat.meadow,
];

function nextOpening(state: ForestState, layer: Layer, arrivalDay: number) {
  if (waterLayer(arrivalDay) === layer) return "";
  for (let offset = 1; offset < geography.cycle.length; offset++) {
    const day = arrivalDay + offset;
    if (waterLayer(day) !== layer) continue;
    const { rope, roots } = state.water.chamber;
    return layer === "high" && !rope && !roots
      ? ` · High water: Day ${day} (needs rope or roots)`
      : ` · Next opening: Day ${day}`;
  }
  return "";
}

function shoalAvailability(day: number, side: (typeof shores)[number]) {
  const { from, until } = shore[side];
  const marker = waterDay(day);
  if (exposed(day, side))
    return `Stones exposed · Flood at dawn Day ${day + until - marker + 1}`;
  const offset = marker > until ? geography.cycle.length : 0;
  return `Stones flooded · Exposed Day ${day + offset + from - marker}`;
}

function berryAvailability(state: ForestState) {
  const { reserve, ripeOn } = state.water.habitat;
  if (reserve) return `Left for birds · Next harvest Day ${ripeOn}`;
  if (state.day < ripeOn) return `Next harvest Day ${ripeOn}`;
  return state.night
    ? "Ripe · Gather by day"
    : "Ripe · Gather or leave for birds";
}

function backbayWarning(state: ForestState) {
  if (state.night)
    return state.night.wolf.some((cell) => distance(cell, bay.narrows) === 0)
      ? "Wolf patrol in the narrows · Take the high bank"
      : undefined;
  if (state.day >= state.wolfRetreat && bayWolfStop(state))
    return "Wolf expected after dusk · Return by the high bank";
}

function birdsAtMooring(state: ForestState, side: (typeof shores)[number]) {
  const { nest } = state.water;
  if (nest.flight?.side !== side) return;
  const { watch, watchEnd } = geography.nest;
  if (state.minute > watchEnd) return "Nest birds have left";
  if (state.minute >= watch)
    return `Nest birds here now · Until ${timeOfDay(watchEnd)}`;
  return `Watch nest birds ${timeOfDay(watch)}–${timeOfDay(watchEnd)}`;
}

function shoalRestHint(state: ForestState, side: Shore) {
  const { rested } = state.water.pools[side];
  if (!rested) return undefined;
  return `No snail refill for ${rested} submerged ${rested === 1 ? "dawn" : "dawns"}.`;
}

export function WaterGuide({
  state,
  target,
  session,
}: {
  state: ForestState;
  target: Point | null;
  session: ForestSession;
}) {
  const visit = state.water.chamber.visit;
  const isDestination = (point: Point) =>
    target !== null && distance(target, point) === 0;
  const travel = (site: CavernDestination, detail?: string) => (
    <button
      type="button"
      key={site.name}
      aria-label={site.name}
      aria-pressed={isDestination(site)}
      aria-describedby={detail ? site.name.replaceAll(" ", "-") : undefined}
      onClick={() => session.go(site)}
    >
      {site.name}
      {detail && <small id={site.name.replaceAll(" ", "-")}>{detail}</small>}
    </button>
  );
  if (visit) {
    const closingDay = cavernClosingDay(state.day, visit.layer);
    return (
      <>
        {closingDay !== null && (
          <p className="forest-water">
            Water turns at dawn on Day {closingDay}. The safety line leads back
            to shore.
          </p>
        )}
        <nav
          className="forest-landmarks forest-water"
          aria-label="Walk in the cavern"
        >
          {cavernDestinations(visit.layer).map((site) =>
            travel(
              site,
              site === geography.chamber.wood
                ? state.water.chamber.wood
                  ? "Timber already gathered"
                  : `${geography.chamber.timber} wood available`
                : undefined,
            ),
          )}
        </nav>
      </>
    );
  }
  const side = localShoal(state);
  return (
    <>
      <nav
        className="forest-landmarks forest-water"
        aria-label="Cavern entrances"
      >
        {shoreGates(state).map((site) => {
          const layer = site === geography.chamber.low.bank ? "low" : "high";
          const result = entranceForecast(state, layer);
          const eta = result
            ? `~${result.day === state.day ? "" : `Day ${result.day}, `}${timeOfDay(result.minute)} · ${
                tideMayChangeDuringWalk(state, layer, result)
                  ? "Tide may change before arrival"
                  : `${result.reason}${nextOpening(state, layer, result.day)}`
              }${result.night ? " · Through night" : ""}`
            : "No walkable route";
          return travel(site, eta);
        })}
        {side &&
          exposed(state.day, side) &&
          travel(
            state.player.x >= 33
              ? { ...shore[side].bank, name: "Step back to dry land" }
              : { ...shore[side].bed, name: "Follow the exposed stones" },
          )}
      </nav>
      <details className="forest-guide">
        <summary>River landmarks</summary>
        <nav className="forest-landmarks" aria-label="Walk to a river landmark">
          {shoalSites.map((site) =>
            travel(
              site,
              [
                shoalAvailability(state.day, site.side),
                birdsAtMooring(state, site.side),
                shoalRestHint(state, site.side),
              ]
                .filter(Boolean)
                .join(" · "),
            ),
          )}
          {riverSites.map((site) =>
            travel(
              site,
              site === habitat.source
                ? berryAvailability(state)
                : site === bay.sites.main
                  ? backbayWarning(state)
                  : undefined,
            ),
          )}
        </nav>
      </details>
      {state.water.chamber.seeds && !state.water.chamber.planted && (
        <nav className="forest-landmarks" aria-label="Cavern seed destination">
          {travel({ ...habitat.south, name: "Cavern seeds · South Hollow" })}
        </nav>
      )}
      <ForestFieldNotes
        state={state}
        session={session}
        isDestination={isDestination}
      />
    </>
  );
}
