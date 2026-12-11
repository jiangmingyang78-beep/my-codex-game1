import { LockKeyhole } from "lucide-react";
import { useId } from "react";
import { HeroPortrait } from "./Overlays";
import { commands } from "./commands";
import type { UiState } from "./store";

export function HeroPicker({ title }: { title: UiState["title"] }) {
  const rosterId = useId();
  const selected = title.heroes.find(
    ({ definition }) => definition.id === title.selectedHeroId,
  );
  const hero = selected?.definition;
  return (
    <>
      <fieldset
        aria-label="Choose a hero"
        className="grid grid-cols-2 gap-1 min-[400px]:grid-cols-3 sm:grid-cols-5 sm:gap-2"
      >
        {title.heroes.map(({ definition, unlocked, unlockText }) => {
          const active = definition.id === title.selectedHeroId;
          const color = active
            ? "border-ember bg-ember/10 text-ember"
            : "border-border bg-muted text-foreground";
          const unlockId = unlocked
            ? undefined
            : `${rosterId}-unlock-${definition.id}`;
          return (
            <button
              key={definition.id}
              type="button"
              aria-pressed={active}
              aria-describedby={unlockId}
              onClick={() => commands.selectHero(definition.id)}
              className={`flex min-w-0 flex-col items-center gap-1.5 border-2 px-1 py-2 hover:border-frost focus-visible:outline-2 focus-visible:outline-frost ${color}`}
            >
              <HeroPortrait
                hero={definition}
                unlocked={unlocked}
                displayImage={active}
              />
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
              {unlockId && (
                <span hidden id={unlockId}>
                  Unlock requirement: {unlockText}
                </span>
              )}
            </button>
          );
        })}
      </fieldset>
      {hero && (
        <div
          className="pixel-panel-flat flex items-start gap-3 px-3 py-2.5 text-sm"
          aria-live="polite"
        >
          <HeroPortrait hero={hero} unlocked={selected?.unlocked ?? true} />
          <div className="grid min-w-0 flex-1 gap-1">
            <h2 className="font-pixel font-bold text-frost">
              {hero.name} · {hero.epithet}
            </h2>
            <p>{hero.bio}</p>
            <p className="text-muted-foreground">“{hero.quote}”</p>
            <p>
              <span className="font-bold text-ember">{hero.traitName}</span> ·{" "}
              {hero.traitDesc}
            </p>
            {selected && !selected.unlocked && (
              <p id="hero-unlock-condition" className="text-warning">
                Unlock requirement · {selected.unlockText}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
