import { worldText } from "@/adapters/worldText";
import { loadGameData } from "@/core/gameData";
import { aggregateDifficultyContracts } from "@/systems/combat/difficultyContracts";
import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { HeroPicker } from "./HeroPicker";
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
  return (
    <TitleShell
      tagline={title.worldTagline}
      notes={
        title.notes.length ? <TitleNotes notes={title.notes} /> : undefined
      }
    >
      {adventureOpen ? (
        <>
          <HeroPicker title={title} />
          <div className="flex flex-col gap-2">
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
            <details className="pixel-panel-flat px-3 py-2 text-sm">
              <summary className="cursor-pointer text-frost">
                <span className="font-bold">Ember Contracts</span>{" "}
                <span aria-live="polite">
                  · {heat} Heat · ×{rewardMultiplier.toFixed(2)} meta progress
                </span>
              </summary>
              <fieldset
                aria-label="Ember Contracts"
                className="mt-2 grid gap-1"
              >
                {contractOptions}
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
                    A new run will replace your current Adventure save when it
                    saves. Export the existing save first if you want to keep
                    it.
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
                  Best survival {formatBest(title.eternalBestSec)} · Most kills{" "}
                  {title.eternalBestKills ?? 0}
                </span>
              )}
            </PixelButton>
          </div>
        </>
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
      {adventureOpen && !title.hasSave && !title.notice && (
        <p className="text-center text-xs text-muted-foreground">
          No saved game
        </p>
      )}
    </TitleShell>
  );
}
