import { useRef, useState, useSyncExternalStore } from "react";
import { availableActions, canChoosePlan } from "../sim/commands";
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
import { ForestMap } from "./ForestMap";
import { ForestSession } from "./session";
import { useForestControls } from "./useForestControls";

function timeOfDay(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function growthStage(plant: Growth) {
  if (plant.ready) return "ready";
  if (plant.age >= balance.growthDays) return "picked";
  return plant.age ? "sprouting" : "dormant";
}

export function ForestEdge() {
  const [session] = useState(() => new ForestSession());
  const resetDialog = useRef<HTMLDialogElement>(null);
  useForestControls(session, resetDialog);
  const { state, target, status } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  const air = wind(state);
  const { shade, opening } = habitat(state);
  const atLookout = near(state, landmarks.lookout);
  const actions = availableActions(state);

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
              {air.from} {air.arrow}
            </span>
          </div>
          <ForestMap session={session} />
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
          <p className="forest-help">
            Tap the map or use WASD / arrow keys to move. E interacts and F uses
            a fern or food.
          </p>
          <output className="forest-log">{state.last}</output>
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
          {(atLookout || actions.length > 0) && (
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
