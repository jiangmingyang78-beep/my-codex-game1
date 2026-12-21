import { canalObserved } from "@/adapters/futureAdapter";
import { liveWorld } from "@/adapters/liveWorld";
import {
  ancientTree,
  createWorldContent,
  lighthouse,
  mechWeapon,
} from "@/core/features/flags";
import { eastBank, eastOpen } from "../sim/deer";
import { landmarks } from "../sim/state";
import { near } from "../sim/terrain";
import { AncientTreeCard } from "./AncientTreeCard";
import { ForestMap } from "./ForestMap";
import { LighthouseCard } from "./LighthouseCard";
import { deerLanguage, deerText as t } from "./deerText";
import type { ForestSession } from "./session";
import { timeOfDay } from "./timeOfDay";

export function DeerView({ session }: { session: ForestSession }) {
  const { state, status, observing, running } = session.getSnapshot();
  const observedBank = liveWorld && canalObserved(liveWorld.journal);
  const { flowing, presentDay } = session.east!;
  let tree = null;
  if (ancientTree && liveWorld) {
    tree = (
      <AncientTreeCard journal={liveWorld.journal} presentDay={presentDay} />
    );
  }
  return (
    <main className="forest" style={{ paddingBottom: "5rem" }}>
      <header className="forest-heading">
        <h1>{t.title}</h1>
        <span>
          {t.present} {presentDay}
        </span>
      </header>
      <div className="forest-layout">
        <section className="forest-panel">
          <div className="forest-clock">
            <span>
              {t.day} {state.day} · {timeOfDay(state.minute)}
            </span>
            <span>
              {t.location} {state.player.x}, {state.player.y}
            </span>
          </div>
          <ForestMap session={session} />
          <nav className="forest-landmarks">
            <button
              type="button"
              aria-pressed={running}
              onClick={() => session.toggleRun()}
            >
              {t.run}
            </button>
            <button
              type="button"
              aria-pressed={observing}
              aria-keyshortcuts="E"
              onClick={() => session.observe()}
            >
              {t.observe}
            </button>
            <button type="button" onClick={() => session.go(landmarks.fern)}>
              {t.forest}
            </button>
            <button type="button" onClick={() => session.go(eastBank)}>
              {t.bank}
            </button>
          </nav>
          <p className="forest-help">{t.help}</p>
        </section>
        <aside className="forest-panel">
          <h2>{t.river}</h2>
          <p aria-live="polite">
            {observedBank
              ? flowing
                ? t.flow
                : t.dry
              : near(state, eastBank)
                ? t.look
                : t.travel}
          </p>
          <h2>{t.route}</h2>
          <p aria-live="polite">
            {observing ? (eastOpen(state) ? t.gap : t.intact) : t.track}
          </p>
          <button type="button" onClick={() => session.rest()}>
            {state.night ? t.sleep : t.dusk}
          </button>
          <p className="forest-help">{t.clock}</p>
          <output className="forest-log">
            {state.last === t.blocked ? t.blocked : status}
          </output>
          {mechWeapon &&
            liveWorld &&
            liveWorld.mechanisms?.nightPath(
              createWorldContent(liveWorld)(liveWorld.journal),
              liveWorld.journal,
              Boolean(state.night),
            ) && (
              <p data-migration-path="">
                {deerLanguage === "zh"
                  ? "东塔灯光照出鹿群经过的小径。"
                  : "Light from the eastern beacon traces the herd’s path."}
              </p>
            )}
          {tree}
          {lighthouse && liveWorld && (
            <LighthouseCard
              journal={liveWorld.journal}
              presentDay={presentDay}
            />
          )}
        </aside>
      </div>
    </main>
  );
}
