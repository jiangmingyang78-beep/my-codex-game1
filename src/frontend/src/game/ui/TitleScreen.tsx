import { loadGameData } from "@/core/gameData";
import { aggregateDifficultyContracts } from "@/systems/combat/difficultyContracts";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { version } from "../../../package.json";
import { HeroPortrait } from "./HeroPortrait";
import { PixelButton } from "./PixelButton";
import { PortableSaveControls } from "./PortableSaveControls";
import { SeasonsDiorama } from "./SeasonsDiorama";
import { commands } from "./commands";
import { useUi } from "./store";
import { watchTitleSave } from "./titleInfo";

const CONTROLS: [string, string][] = [
  ["WASD / arrow keys", "Move"],
  ["E", "Interact / gather"],
  ["Space", "Attack"],
  ["Shift", "Snow Dash"],
  ["F / G", "Torch flare / dim (Adventure)"],
  ["1–9", "Use quick slot"],
  ["Esc", "Pause"],
];

function formatBest(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

export function TitleScreen() {
  const [adventureOpen, setAdventureOpen] = useState(false);
  const [saveReady, setSaveReady] = useState(false);
  const [confirmAt, setConfirmAt] = useState<number | null>();
  useEffect(() => watchTitleSave(() => setSaveReady(true)), []);
  const [contractIds, setContractIds] = useState<string[]>([]);
  const contracts = loadGameData().difficultyContracts;
  const { heat, rewardMultiplier } = aggregateDifficultyContracts(
    contractIds,
    contracts,
  );
  const title = useUi((s) => s.title);
  const selected = title.heroes.find(
    ({ definition }) => definition.id === title.selectedHeroId,
  );
  const hero = selected?.definition;
  return (
    <div className="pointer-events-auto absolute inset-0 overflow-y-auto bg-night/40 px-3">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-4 py-4">
        <header className="text-center">
          <p className="font-pixel text-xs tracking-[4px] text-frost text-pixel-shadow">
            {title.worldTagline} · v{version}
          </p>
          <h1 className="font-pixel mt-2 text-2xl font-bold text-ember-glow sm:text-3xl">
            Emberwood: Last Torch
          </h1>
        </header>
        <div className="pixel-panel pointer-events-auto flex flex-col gap-3 p-3 sm:p-5">
          {adventureOpen ? (
            <>
              <div
                aria-label="Choose a hero"
                className="grid grid-cols-2 gap-1 min-[400px]:grid-cols-3 sm:grid-cols-5 sm:gap-2"
              >
                {title.heroes.map(({ definition, unlocked }) => {
                  const active = definition.id === title.selectedHeroId;
                  const color = active
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-border bg-muted text-foreground";
                  return (
                    <button
                      key={definition.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => commands.selectHero(definition.id)}
                      className={`flex min-w-0 flex-col items-center gap-1.5 border-2 px-1 py-2 hover:border-frost focus-visible:outline-2 focus-visible:outline-frost ${color}`}
                    >
                      <HeroPortrait hero={definition} unlocked={unlocked} />
                      <span className="font-pixel text-xs font-bold sm:text-sm">
                        {definition.name}
                      </span>
                      <span className="hidden text-xs sm:inline">
                        {definition.roleTag}
                      </span>
                      <span
                        className={
                          unlocked
                            ? "text-xs text-frost"
                            : "flex items-center gap-0.5 text-xs text-muted-foreground"
                        }
                      >
                        {!unlocked && (
                          <LockKeyhole
                            size={12}
                            aria-hidden="true"
                            className="hidden sm:block"
                          />
                        )}
                        {unlocked ? "Unlocked" : "Locked"}
                      </span>
                    </button>
                  );
                })}
              </div>
              {hero && (
                <div
                  className="pixel-panel-flat flex items-start gap-3 px-3 py-2.5 text-sm"
                  aria-live="polite"
                >
                  <HeroPortrait
                    hero={hero}
                    unlocked={selected?.unlocked ?? true}
                  />
                  <div className="grid min-w-0 flex-1 gap-1">
                    <h2 className="font-pixel font-bold text-frost">
                      {hero.name} · {hero.epithet}
                    </h2>
                    <p>{hero.bio}</p>
                    <p className="text-muted-foreground">“{hero.quote}”</p>
                    <p>
                      <span className="font-bold text-ember">
                        {hero.traitName}
                      </span>{" "}
                      · {hero.traitDesc}
                    </p>
                    {selected && !selected.unlocked && (
                      <p id="hero-unlock-condition" className="text-warning">
                        Unlock requirement · {selected.unlockText}
                      </p>
                    )}
                  </div>
                </div>
              )}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-sm font-bold text-ember">
                    Adventure Mode
                  </span>
                  <PixelButton
                    variant="ghost"
                    onClick={() => {
                      setConfirmAt(undefined);
                      setAdventureOpen(false);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs"
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    Back
                  </PixelButton>
                </div>
                <details className="pixel-panel-flat px-3 py-2 text-sm">
                  <summary className="cursor-pointer text-frost">
                    <span className="font-bold">Ember Contracts</span>{" "}
                    <span aria-live="polite">
                      · {heat} Heat · ×{rewardMultiplier.toFixed(2)} meta
                      progress
                    </span>
                  </summary>
                  <fieldset
                    aria-label="Ember Contracts"
                    className="mt-2 grid gap-1"
                  >
                    {[...contracts.values()].map(
                      ({ id, name, desc, heat, rewardBonus }) => (
                        <label
                          key={id}
                          className="flex cursor-pointer items-start gap-2 border border-border px-2 py-1.5"
                        >
                          <input
                            className="mt-1 shrink-0 accent-ember"
                            type="checkbox"
                            checked={contractIds.includes(id)}
                            onChange={({ currentTarget: { checked } }) =>
                              setContractIds((ids) =>
                                checked
                                  ? [...ids, id]
                                  : ids.filter(
                                      (selectedId) => selectedId !== id,
                                    ),
                              )
                            }
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap justify-between gap-x-2">
                              <span className="font-bold">{name}</span>
                              <span className="text-frost">
                                +{heat} Heat · +{Math.round(rewardBonus * 100)}%
                              </span>
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {desc}
                            </span>
                          </span>
                        </label>
                      ),
                    )}
                  </fieldset>
                </details>
                <PixelButton
                  data-ocid="title.new_game_button"
                  disabled={!saveReady || selected?.unlocked === false}
                  aria-describedby={
                    selected?.unlocked === false
                      ? "hero-unlock-condition"
                      : undefined
                  }
                  onClick={() => {
                    if (title.hasSave) setConfirmAt(title.savedAt);
                    else commands.newGame(contractIds);
                  }}
                  className="w-full py-2.5 text-base disabled:opacity-50"
                >
                  New Game
                </PixelButton>
                {confirmAt !== undefined &&
                  confirmAt === title.savedAt &&
                  title.hasSave && (
                    <div className="pixel-panel-flat space-y-2 px-3 py-2 text-xs">
                      <output className="block text-warning">
                        A new run will replace your current Adventure save when
                        it saves. Export the existing save first if you want to
                        keep it.
                      </output>
                      <div className="flex flex-wrap gap-2">
                        <PixelButton
                          variant="ghost"
                          onClick={() => setConfirmAt(undefined)}
                        >
                          Keep current save
                        </PixelButton>
                        <PixelButton
                          disabled={selected?.unlocked === false}
                          onClick={() => commands.newGame(contractIds)}
                        >
                          Start new run
                        </PixelButton>
                      </div>
                    </div>
                  )}
                <PixelButton
                  variant="ghost"
                  data-ocid="title.continue_button"
                  disabled={!saveReady || !title.hasSave}
                  aria-describedby={
                    saveReady && title.checkpoint
                      ? "adventure-checkpoint"
                      : undefined
                  }
                  onClick={() => commands.continueGame()}
                  className="w-full py-2.5 text-base"
                >
                  Continue Game
                </PixelButton>
                {saveReady && title.checkpoint && (
                  <p
                    id="adventure-checkpoint"
                    className="pixel-panel-flat px-3 py-2 text-xs leading-relaxed text-frost"
                  >
                    <span className="block font-semibold">
                      Saved checkpoint: {title.checkpoint.when}
                    </span>
                    <span className="block">
                      {title.checkpoint.hero} · {title.checkpoint.region}
                    </span>
                    <span className="block">
                      Campfire Lv. {title.checkpoint.campLevel} · Ember Seals{" "}
                      {title.checkpoint.seals}
                    </span>
                  </p>
                )}
                {saveReady && (
                  <PortableSaveControls
                    hasSave={title.hasSave}
                    savedAt={title.savedAt}
                  />
                )}
                <PixelButton
                  data-ocid="title.eternal_button"
                  disabled={selected?.unlocked === false}
                  onClick={() => commands.newEternal()}
                  className="flex flex-col items-center gap-0.5 py-2 text-base disabled:opacity-50"
                >
                  <span>Eternal Mode</span>
                  <span className="text-xs font-normal">
                    Choose your gear · Defend a lone fire · Face endless waves
                  </span>
                  {title.eternalBestSec !== undefined && (
                    <span className="text-xs text-frost">
                      Best survival {formatBest(title.eternalBestSec)} · Most
                      kills {title.eternalBestKills ?? 0}
                    </span>
                  )}
                </PixelButton>
              </div>
            </>
          ) : (
            <>
              <SeasonsDiorama />
              <div className="grid grid-cols-2 gap-2">
                <PixelButton
                  data-ocid="title.adventure_button"
                  onClick={() => setAdventureOpen(true)}
                  className="flex flex-col items-center justify-center gap-0.5 py-3 text-base"
                >
                  <span>Adventure Mode</span>
                  <span className="text-xs font-normal">
                    {title.hasSave
                      ? "Continue a saved game · Explore the snowy woods"
                      : "Explore the snowy woods · Light the beacon"}
                  </span>
                </PixelButton>
                <PixelButton
                  variant="ghost"
                  data-ocid="title.survival_button"
                  onClick={() => window.location.assign("./survival.html")}
                  className="flex flex-col items-center justify-center gap-0.5 py-3 text-base"
                >
                  <span>Survival Mode</span>
                  <span className="text-xs font-normal text-frost">
                    Sandbox camp · Cross-mode unlocks{" "}
                    {title.crossModeUnlockCount}/{title.crossModeUnlockTotal}
                  </span>
                </PixelButton>
              </div>
            </>
          )}
          {title.notice && (
            <output className="block border-2 border-warning/60 bg-night/70 px-3 py-2 text-xs text-warning">
              {title.notice}
            </output>
          )}
          {!title.hasSave && !title.notice && (
            <p className="text-center text-xs text-muted-foreground">
              No saved game
            </p>
          )}
        </div>
        <dl className="pixel-panel-flat flex flex-wrap justify-center gap-x-4 gap-y-1 px-3 py-2 text-xs">
          {CONTROLS.map(([key, action]) => (
            <div key={key} className="flex gap-1">
              <dt className="font-pixel text-ember">{key}</dt>
              <dd className="text-foreground">{action}</dd>
            </div>
          ))}
        </dl>
        {title.notes.length > 0 && (
          <div className="pixel-panel-flat pointer-events-auto px-3 py-2 text-xs">
            {title.notes.map((n) => (
              <details key={n.id} className="py-1">
                <summary className="cursor-pointer font-pixel text-frost">
                  {n.title}
                </summary>
                <p className="mt-1 text-foreground">{n.body}</p>
              </details>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
