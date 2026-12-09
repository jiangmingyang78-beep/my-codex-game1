import { HUD_ENTITY, HudPresenceTrait } from "@/core/ecs/hudTraits";
import itemCatalog from "@/data/items.json";
import { Flame, X } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { PixelButton } from "./PixelButton";
import { RecipeCard, canCraft } from "./RecipeCard";
import { commands } from "./commands";
import { type RecipeCategory, useUi } from "./store";
import { useTrait } from "./useTrait";

type CraftFilter = "all" | RecipeCategory;

const outputNames = new Map(
  itemCatalog.items.map(({ id, name }) => [id, name.toLowerCase()]),
);

const FILTERS: readonly { id: CraftFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "equipment", label: "Equipment" },
  { id: "supply", label: "Supplies" },
  { id: "camp", label: "Camp and materials" },
];

export function CraftPanel() {
  const craft = useUi((s) => s.craft);
  const eternal = useTrait(HUD_ENTITY, HudPresenceTrait, "eternal") ?? false;
  const [filter, setFilter] = useState<CraftFilter>("all");
  const [showLocked, setShowLocked] = useState(false);
  const [search, setSearch] = useState("");
  const [readyOnly, setReadyOnly] = useState(false);
  const [newOnly, setNewOnly] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const newFilter = useRef<HTMLInputElement>(null);
  const modalKeys = useRef(new Set<string>());
  const hasCraft = Boolean(craft);
  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!hasCraft || !modal) return;
    modal.showModal();
    return () => modal.close();
  }, [hasCraft]);
  if (!craft) return null;

  const query = search.trim().toLowerCase();
  const rows = craft.rows.filter((row) => {
    if (filter !== "all" && row.category !== filter) return false;
    if (!showLocked && !row.unlocked) return false;
    if (readyOnly && !canCraft(row)) return false;
    if (newOnly && (!row.unlocked || !row.unread)) return false;
    if (row.name.toLowerCase().includes(query)) return true;
    const output = row.outputItemId && outputNames.get(row.outputItemId);
    if (output?.includes(query)) return true;
    return row.materials.some((material) =>
      material.name.toLowerCase().includes(query),
    );
  });
  const resultsText = rows.length
    ? `${rows.length} ${rows.length === 1 ? "recipe" : "recipes"}`
    : newOnly && !craft.rows.some((row) => row.unlocked && row.unread)
      ? "No new recipes. Reset filters to browse known recipes."
      : readyOnly && !craft.rows.some(canCraft)
        ? "Nothing is craftable now. Reset filters to see what's missing."
        : "No recipes match your filters.";
  function resetFilters() {
    setFilter("all");
    setShowLocked(false);
    setSearch("");
    setReadyOnly(false);
    setNewOnly(false);
    searchInput.current?.focus();
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="craft-panel-title"
      aria-modal="true"
      className="pixel-panel pointer-events-auto fixed inset-x-0 top-0 bottom-0 m-auto w-[calc(100%_-_1.5rem)] max-w-4xl overflow-hidden p-0 text-foreground backdrop:bg-night/60"
      onCancel={(event) => {
        event.preventDefault();
        commands.closeCraft();
      }}
      onKeyDown={(event) => {
        if (!event.repeat) modalKeys.current.add(event.code);
        event.stopPropagation();
      }}
      onKeyUp={(event) => {
        // Phaser also prevents the default Space action on keyup. Keep modal
        // keys local, but let a key held before opening release in the game.
        if (modalKeys.current.delete(event.code)) event.stopPropagation();
      }}
    >
      <section
        aria-label="Campfire crafting"
        className="flex max-h-[calc(100dvh_-_1.5rem)] flex-col"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 p-3 sm:p-4">
          <div>
            <h2
              id="craft-panel-title"
              className="font-pixel flex items-center gap-2 text-lg font-bold text-ember-glow"
            >
              <Flame size={20} /> Campfire crafting
            </h2>
            <p className="text-xs text-frost">
              Campfire level {craft.campLevel} / {craft.maxCampLevel}
              {!eternal && (
                <>
                  {" · Relay Braziers "}
                  {craft.relayKits} · Unlit fire stations {craft.unlitRelays}
                </>
              )}
            </p>
            {eternal ? (
              <p className="text-xs text-frost">Combat paused.</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Game paused. Use a Relay Brazier at an unlit fire station.
              </p>
            )}
          </div>
          <PixelButton
            variant="ghost"
            aria-label="Close"
            onClick={() => commands.closeCraft()}
            className="shrink-0 p-2 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
          >
            <X size={16} />
          </PixelButton>
        </header>
        <div
          data-testid="recipe-scroll"
          className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-3 pb-3 sm:px-4 sm:pb-4"
        >
          <fieldset
            aria-label="Recipe categories"
            className="flex flex-wrap gap-1.5"
          >
            {FILTERS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(tab.id)}
                  className={`font-pixel border-2 px-2.5 py-1 text-xs [@media(pointer:coarse)]:min-h-11 focus-visible:outline-2 focus-visible:outline-frost ${
                    active
                      ? "border-ember bg-ember/15 text-ember"
                      : "border-border bg-muted text-foreground hover:border-frost"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </fieldset>
          <div className="flex items-center gap-2">
            <input
              ref={searchInput}
              type="search"
              aria-label="Search recipes"
              placeholder="Search by recipe, item, or ingredient"
              className="w-full min-w-0 border-2 border-border bg-muted px-2 py-1 text-sm text-foreground [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-base"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search.length > 0 && (
              <PixelButton
                variant="ghost"
                onClick={() => {
                  setSearch("");
                  searchInput.current?.focus();
                }}
                className="shrink-0 [@media(pointer:coarse)]:min-h-11"
              >
                Clear search
              </PixelButton>
            )}
          </div>
          <fieldset
            aria-label="Recipe filters"
            className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-frost"
          >
            <label className="flex items-center gap-1.5 [@media(pointer:coarse)]:min-h-11">
              <input
                type="checkbox"
                checked={readyOnly}
                onChange={(event) => setReadyOnly(event.target.checked)}
              />{" "}
              Craftable now
            </label>
            <label className="flex items-center gap-1.5 [@media(pointer:coarse)]:min-h-11">
              <input
                type="checkbox"
                ref={newFilter}
                checked={newOnly}
                onChange={(event) => setNewOnly(event.target.checked)}
              />{" "}
              New recipes only
            </label>
            <label className="flex items-center gap-1.5 [@media(pointer:coarse)]:min-h-11">
              <input
                type="checkbox"
                checked={showLocked}
                onChange={(event) => setShowLocked(event.target.checked)}
              />{" "}
              Show locked recipes
            </label>
          </fieldset>
          <output className="text-xs text-frost">{resultsText}</output>
          {rows.length === 0 ? (
            <PixelButton
              variant="ghost"
              className="self-start [@media(pointer:coarse)]:min-h-11"
              onClick={resetFilters}
            >
              Reset filters
            </PixelButton>
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {rows.map((row) => (
                <RecipeCard
                  key={row.id}
                  row={row}
                  onView={(id) => {
                    commands.viewRecipe(id);
                    if (newOnly)
                      newFilter.current?.focus({ preventScroll: true });
                  }}
                />
              ))}
            </ul>
          )}
        </div>
      </section>
    </dialog>
  );
}
