import { useRef, useState, useSyncExternalStore } from "react";
import { backbayLocal } from "../sim/backbay";
import {
  availableActions,
  canChoosePlan,
  primaryAction,
} from "../sim/commands";
import { canopy, habitat, wind } from "../sim/ecology";
import {
  type Growth,
  balance,
  belt,
  landmarkIds,
  landmarks,
  planIds,
  plans,
} from "../sim/state";
import { near } from "../sim/terrain";
import { geography, waterDay } from "../sim/waterState";
import { ForestMap } from "./ForestMap";
import { LegacyDialog } from "./LegacyDialog";
import { WaterGuide } from "./WaterGuide";
import { ForestSession } from "./session";
import { timeOfDay } from "./timeOfDay";
import { useForestControls } from "./useForestControls";

function growthStage(plant: Growth) {
  if (plant.ready) return "ready";
  if (plant.age >= balance.growthDays) return "picked";
  return plant.age ? "sprouting" : "dormant";
}

export function ForestEdge() {
  const [session] = useState(() => new ForestSession());
  const resetDialog = useRef<HTMLDialogElement>(null);
  const legacyDialog = useRef<HTMLDialogElement>(null);
  useForestControls(session, resetDialog, legacyDialog);
  const { state, target, status } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  const air = wind(state);
  const { shade, opening } = habitat(state);
  const atLookout = near(state, landmarks.lookout);
  const atBay = backbayLocal(state) === "main";
  const offered = availableActions(state);
  const primary = primaryAction(state, offered);
  const actions = offered.filter((action) => action !== primary);
  const visit = state.water.chamber.visit;
  const tide = waterDay(state.day);

  return (
    <main className="forest">
      <header className="forest-heading">
        <h1>Forest Edge</h1>
        <nav aria-label="Expedition menu">
          <a href="./">Main menu</a>
          <button
            type="button"
            onClick={() => resetDialog.current?.showModal()}
          >
            Restart
          </button>
        </nav>
      </header>
      <div className="forest-layout">
        <section
          className="forest-panel forest-world"
          aria-label="Expedition map"
        >
          <div className="forest-clock">
            <span>
              Day {state.day} · {timeOfDay(state.minute)} ·{" "}
              {state.night ? "Night" : "Daylight"}
            </span>
            <span>
              {visit
                ? visit.layer === "low"
                  ? "Underriver Cavern · Mud floor"
                  : "Underriver Cavern · High shelf"
                : `Water day ${tide}/${geography.cycle.length} · ${geography.cycle[tide - 1]}`}
            </span>
            {!visit && (
              <span>
                {air.from} {air.arrow}
              </span>
            )}
          </div>
          <ForestMap session={session} />
          {primary && (
            <button
              className="forest-primary"
              type="button"
              aria-label={primary.label}
              aria-keyshortcuts="E"
              onClick={() => session.act(primary.id)}
            >
              {primary.label} <kbd>E</kbd>
            </button>
          )}
          {!visit && (
            <nav className="forest-landmarks" aria-label="Walk to a landmark">
              {landmarkIds.map((id) => {
                const landmark = landmarks[id];
                return (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={
                      target?.x === landmark.x && target.y === landmark.y
                    }
                    onClick={() => session.go(landmark)}
                  >
                    {landmark.name}
                  </button>
                );
              })}
            </nav>
          )}
          <WaterGuide state={state} target={target} session={session} />
          <p className="forest-help">
            Tap the map or use WASD / arrow keys to move. E interacts and F uses
            a fern or food.
          </p>
          <output className="forest-log">{state.last}</output>
          <LegacyDialog state={state} session={session} dialog={legacyDialog} />
        </section>
        <aside
          className="forest-panel"
          aria-label="Expedition supplies and actions"
        >
          <dl className="forest-stats">
            <div>
              <dt>Health</dt>
              <dd>
                {state.health}/{balance.maxHealth}
              </dd>
            </div>
            <div>
              <dt>Wood</dt>
              <dd>{state.wood}</dd>
            </div>
            <div>
              <dt>Food</dt>
              <dd>{state.food}</dd>
            </div>
            <div>
              <dt>Ferns</dt>
              <dd>{state.herbs}</dd>
            </div>
            <div>
              <dt>Shelterbelt</dt>
              <dd>
                {canopy(state)}/{belt.length}
              </dd>
            </div>
            <div>
              <dt>Crops</dt>
              <dd>
                {state.crops}/{balance.maxCrops}
              </dd>
            </div>
          </dl>
          {!visit && (
            <>
              <h2>Logging plan</h2>
              <div className="forest-plans">
                {planIds.map((plan) => (
                  <button
                    key={plan}
                    type="button"
                    disabled={!canChoosePlan(state, plan)}
                    aria-pressed={state.worked && state.plan === plan}
                    onClick={() => session.plan(plan)}
                  >
                    <strong>{plans[plan].label}</strong>
                    <small>{plans[plan].detail}</small>
                  </button>
                ))}
              </div>
              <p className="forest-help">
                A plan takes you to the logging stump. Felling changes the wolf
                patrol and which plants grow after dawn.
              </p>
            </>
          )}
          {(atLookout || atBay || actions.length > 0) && (
            <section aria-label="Nearby actions" className="forest-actions">
              <h2>Actions</h2>
              {atLookout && (
                <>
                  <button
                    type="button"
                    onClick={() => session.returnHome("short")}
                  >
                    Take the short forest trail
                  </button>
                  <button
                    type="button"
                    onClick={() => session.returnHome("long")}
                  >
                    Take the long riverside trail
                  </button>
                </>
              )}
              {atBay && (
                <>
                  <button
                    type="button"
                    onClick={() => session.returnFromBay("shortcut")}
                  >
                    Take the narrow bank home
                  </button>
                  <button
                    type="button"
                    onClick={() => session.returnFromBay("detour")}
                  >
                    Take the high-bank detour
                  </button>
                </>
              )}
              {actions.map(({ id, label }) => (
                <button key={id} type="button" onClick={() => session.act(id)}>
                  {label}
                </button>
              ))}
            </section>
          )}
          <p className="forest-habitat">
            {shade ? "Shaded grove" : "Exposed grove"} ·{" "}
            {opening ? "Sunny clearing" : "Closed canopy"}
            <br />
            Ferns {growthStage(state.plants.fern)} · Berries{" "}
            {growthStage(state.plants.berry)}
          </p>
          <output className="forest-help">{status}</output>
        </aside>
      </div>
      <dialog
        ref={resetDialog}
        aria-labelledby="forest-reset-title"
        onClose={(event) => {
          if (event.currentTarget.returnValue === "restart") session.reset();
          event.currentTarget.returnValue = "";
        }}
      >
        <h2 id="forest-reset-title">Restart the expedition?</h2>
        <p>This replaces your Forest Edge progress on this device.</p>
        <form method="dialog">
          <button type="submit" value="cancel">
            Keep playing
          </button>
          <button type="submit" value="restart">
            Restart expedition
          </button>
        </form>
      </dialog>
    </main>
  );
}
