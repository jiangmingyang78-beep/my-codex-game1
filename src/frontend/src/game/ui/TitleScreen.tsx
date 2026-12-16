import { worldText } from "@/adapters/worldText";
import { loadGameData } from "@/core/gameData";
import { aggregateDifficultyContracts } from "@/systems/combat/difficultyContracts";
import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { HeroPicker } from "./HeroPicker";
import { NewAdventureConfirmation } from "./NewAdventureConfirmation";
import { PixelButton } from "./PixelButton";
import { PortableSaveControls } from "./PortableSaveControls";
import { SeasonsDiorama } from "./SeasonsDiorama";
import { TitleModeOptions } from "./TitleModeOptions";
import { TitleNotes, TitleShell } from "./TitleShell";
import { commands } from "./commands";
import { useUi } from "./store";
import { watchTitleSave } from "./titleInfo";

function formatBest(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}
export function TitleScreen({
  adventureOpen,
  setAdventureOpen,
}: {
  adventureOpen: boolean;
  setAdventureOpen: (open: boolean) => void;
}) {
  const actionList = useRef<HTMLDivElement>(null);
  const [saveReady, setSaveReady] = useState(false);
  const [confirmAt, setConfirmAt] = useState<number | null>();
  useEffect(() => watchTitleSave(() => setSaveReady(true)), []);
  const [contractIds, setContractIds] = useState<string[]>([]);
  const contracts = loadGameData().difficultyContracts;
  const { heat, rewardMultiplier } = aggregateDifficultyContracts(
    contractIds,
    contracts,
  );
  const contractOptions = useMemo(
    () =>
      adventureOpen
        ? [...contracts.values()].map(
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
                        : ids.filter((selectedId) => selectedId !== id),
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
          )
        : null,
    [adventureOpen, contractIds, contracts],
  );
  const title = useUi((s) => s.title);
  const selected = title.heroes.find(
    ({ definition }) => definition.id === title.selectedHeroId,
  );
  const lockedHero = selected?.unlocked === false;
  const unlockHint = lockedHero ? "hero-unlock-condition" : undefined;
  const confirming =
    confirmAt !== undefined && confirmAt === title.savedAt && title.hasSave;
  function keepCurrent() {
    setConfirmAt(undefined);
    actionList.current
      ?.querySelector<HTMLButtonElement>(
        '[data-ocid="title.new_game_button"]:enabled',
      )
      ?.focus();
  }
  return (
    <TitleShell
      tagline={title.worldTagline}
      notes={
        title.notes.length ? <TitleNotes notes={title.notes} /> : undefined
      }
    >
      {adventureOpen ? (
        <div
          className="contents"
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !confirming) return;
            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat) keepCurrent();
          }}
        >
          <HeroPicker title={title} />
          <div ref={actionList} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-sm font-bold text-ember">
                Adventure Mode
              </span>
              <a href="./?worlds" className="text-sm text-frost">
                {worldText.worlds}
              </a>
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
            <details className="peer pixel-panel-flat px-3 py-2 text-sm">
              <summary className="cursor-pointer text-frost">
                <span className="font-bold">Ember Contracts</span>{" "}
                <span aria-live="polite">
                  · {heat} Heat · ×{rewardMultiplier.toFixed(2)} meta progress
                </span>
              </summary>
              <fieldset
                aria-label="Ember Contracts"
                aria-describedby="adventure-contract-scope"
                className="mt-2 grid gap-1"
              >
                {contractOptions}
              </fieldset>
            </details>
            <p
              id="adventure-contract-scope"
              className="hidden px-3 text-xs text-frost peer-open:block"
            >
              These choices apply to a new Adventure. Continue keeps the
              contracts from your save.
            </p>
            <PixelButton
              data-ocid="title.new_game_button"
              disabled={!saveReady || lockedHero}
              aria-describedby={unlockHint}
              onClick={() => {
                if (title.hasSave) setConfirmAt(title.savedAt);
                else commands.newGame(contractIds);
              }}
              className="w-full py-2.5 text-base disabled:opacity-50"
            >
              New Game
            </PixelButton>
            {confirming && (
              <NewAdventureConfirmation
                locked={lockedHero}
                keep={keepCurrent}
                start={() => commands.newGame(contractIds)}
              />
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
              disabled={lockedHero}
              aria-describedby={unlockHint}
              onClick={() => commands.newEternal()}
              className="flex flex-col items-center gap-0.5 py-2 text-base disabled:opacity-50"
            >
              <span>Eternal Mode</span>
              <span className="text-xs font-normal">
                Choose your gear · Defend a lone fire · Face endless waves
              </span>
              {title.eternalBestSec !== undefined && (
                <span className="text-xs text-frost">
                  Best survival {formatBest(title.eternalBestSec)} · Most kills{" "}
                  {title.eternalBestKills ?? 0}
                </span>
              )}
            </PixelButton>
          </div>
        </div>
      ) : (
        <>
          <SeasonsDiorama />
          <TitleModeOptions
            hasSave={title.hasSave}
            crossModeUnlockCount={title.crossModeUnlockCount}
            crossModeUnlockTotal={title.crossModeUnlockTotal}
            onAdventure={() => setAdventureOpen(true)}
          />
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
    </TitleShell>
  );
}
