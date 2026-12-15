import { useState } from "react";
import { canChoosePlan } from "../sim/commands";
import { canopy } from "../sim/ecology";
import {
  type ForestState,
  type Plan,
  balance,
  belt,
  planIds,
  plans,
} from "../sim/state";
import { makeLoggingArrival } from "./loggingArrival";
import type { ForestSession } from "./session";
import { timeOfDay } from "./timeOfDay";

export function ForestSupplies({ state }: { state: ForestState }) {
  return (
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
  );
}

export function ForestLoggingPlan({
  state,
  pendingPlan,
  session,
}: {
  state: ForestState;
  pendingPlan: Plan | null;
  session: ForestSession;
}) {
  const [forecast] = useState(makeLoggingArrival);
  const choices = planIds.map((plan) => canChoosePlan(state, plan));
  const arrival = choices.some(Boolean) ? forecast(state) : null;
  return (
    <>
      <h2>Logging plan</h2>
      <div className="forest-plans">
        {planIds.map((plan, index) => (
          <button
            key={plan}
            type="button"
            disabled={!choices[index]}
            aria-pressed={state.worked && state.plan === plan}
            onClick={() => session.plan(plan)}
          >
            <strong>{plans[plan].label}</strong>
            <small>{plans[plan].detail}</small>
          </button>
        ))}
      </div>
      <p className="forest-help">
        A plan takes you to the logging stump. Felling changes the wolf patrol
        and which plants grow after dawn.
        <output aria-label="Pending logging plan">
          {pendingPlan && (
            <>
              <br />
              Walking to the stump: {plans[pendingPlan].label}.
            </>
          )}
        </output>
      </p>
      {arrival !== null && arrival >= balance.dusk && (
        <p className="forest-help">
          You'd reach the logging stump at {timeOfDay(arrival)}, too late to
          log. Wait until dawn.
        </p>
      )}
    </>
  );
}
