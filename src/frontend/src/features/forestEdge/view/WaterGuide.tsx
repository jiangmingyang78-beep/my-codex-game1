import {
  type CavernDestination,
  cavernDestinations,
  shoreGates,
} from "../sim/cavern";
import { noteIsOld } from "../sim/fieldNotes";
import { entranceForecast } from "../sim/guidance";
import { localShoal } from "../sim/shore";
import type { ForestState, Point } from "../sim/state";
import { distance } from "../sim/terrain";
import { exposed, geography, shores } from "../sim/waterState";
import type { ForestSession } from "./session";
import { timeOfDay } from "./timeOfDay";

const { bay, habitat, shore } = geography;
const riverSites = [
  ...shores.map((side) => ({ ...shore[side].bank, name: shore[side].name })),
  bay.fork,
  ...Object.values(bay.sites),
  habitat.north,
  habitat.south,
  habitat.source,
  habitat.meadow,
];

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
  const travel = (site: CavernDestination, detail?: string) => (
    <button
      type="button"
      key={site.name}
      aria-label={site.name}
      aria-pressed={target !== null && distance(target, site) === 0}
      aria-describedby={detail ? site.name.replaceAll(" ", "-") : undefined}
      onClick={() => session.go(site)}
    >
      {site.name}
      {detail && <small id={site.name.replaceAll(" ", "-")}>{detail}</small>}
    </button>
  );
  if (visit)
    return (
      <nav
        className="forest-landmarks forest-water"
        aria-label="Walk in the cavern"
      >
        {cavernDestinations(visit.layer).map((site) => travel(site))}
      </nav>
    );
  const side = localShoal(state);
  const notes = Object.entries(state.water.notes).sort(
    ([, a], [, b]) => b.day - a.day || b.minute - a.minute,
  );
  const legacy = state.water.legacy;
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
            ? `~${result.day === state.day ? "" : `Day ${result.day}, `}${timeOfDay(result.minute)} · ${result.reason}${result.night ? " · Through night" : ""}`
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
          {riverSites.map((site) => travel(site))}
        </nav>
      </details>
      {legacy && (
        <button
          className="forest-old-map"
          type="button"
          onClick={() => session.go(legacy.note.at)}
        >
          Inherited field map · Day {legacy.note.day},{" "}
          {timeOfDay(legacy.note.minute)}
          <small>{legacy.note.label}</small>
        </button>
      )}
      {notes.length > 0 && (
        <details className="forest-guide">
          <summary>Hand-drawn maps</summary>
          <nav className="forest-landmarks" aria-label="Walk to a field note">
            {notes.map(([id, note]) => (
              <button
                type="button"
                key={id}
                className={
                  noteIsOld(state, note) ? "forest-old-map" : undefined
                }
                onClick={() => session.go(note.at)}
              >
                {note.label}
                <small>
                  Day {note.day}, {timeOfDay(note.minute)}
                </small>
              </button>
            ))}
          </nav>
        </details>
      )}
    </>
  );
}
