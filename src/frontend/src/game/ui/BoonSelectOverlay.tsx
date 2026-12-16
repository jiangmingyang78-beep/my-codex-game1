import {
  type BoonOffer,
  type EmberBoon,
  capDimConcealment,
} from "@/systems/combat/emberBoons";
import { useEffect, useRef } from "react";
import { commands } from "./commands";

const choiceKeys = ["1", "2", "3"];

export interface BoonOfferView {
  source: BoonOffer["source"];
  cards: { boon: EmberBoon; rank: number }[];
}

const rarityColors = {
  common: "text-muted-foreground",
  rare: "text-sky-300",
  epic: "text-fuchsia-300",
};

function dimConcealmentPreview(boon: EmberBoon, rank: number) {
  const perRank = boon.modifiers.dimConcealment;
  if (!perRank) return null;
  const current = capDimConcealment(perRank * rank);
  const next = capDimConcealment(perRank * (rank + 1));
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  return (
    <span className="text-xs leading-snug text-frost">
      Extra reduction in detection range while Dim:{" "}
      {next - current <= Number.EPSILON
        ? `${percent(current)} (cap reached).`
        : `${percent(current)} → ${percent(next)}.`}
    </span>
  );
}

export function BoonSelectOverlay({ offer }: { offer: BoonOfferView }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="boon-offer-title"
      aria-describedby="boon-offer-source boon-offer-help"
      onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
          return;
        const slot = choiceKeys.indexOf(event.key);
        if (slot < 0) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) commands.selectBoon(offer.cards[slot].boon.id);
      }}
      className="pixel-panel pointer-events-auto m-auto max-h-[90dvh] w-[min(46rem,92vw)] max-w-none overflow-auto border border-ember-glow bg-background p-4 text-foreground backdrop:bg-black/75 sm:p-6"
    >
      <header className="mb-4">
        <p
          id="boon-offer-source"
          className="mb-2 text-xs text-muted-foreground"
        >
          {offer.source === "peak" ? "Ambush cleared" : "Elite defeated"}
        </p>
        <h2
          id="boon-offer-title"
          className="font-pixel text-lg text-ember-glow"
        >
          Choose an Ember Boon
        </h2>
        <p id="boon-offer-help" className="mt-2 text-xs text-muted-foreground">
          Select one boon to continue. You can press 1, 2, or 3.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        {offer.cards.map(({ boon, rank }, slot) => (
          <button
            key={boon.id}
            type="button"
            aria-keyshortcuts={String(slot + 1)}
            onClick={() => commands.selectBoon(boon.id)}
            className="pixel-panel-flat flex min-h-32 flex-col gap-2 border border-border p-3 text-left hover:border-ember-glow focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember-glow sm:min-h-52"
          >
            <span className="flex items-center justify-between gap-2 text-xs">
              <kbd className="font-pixel text-ember-glow">{slot + 1}</kbd>
              <span className={`capitalize ${rarityColors[boon.rarity]}`}>
                {boon.rarity}
              </span>
            </span>
            <span className="font-pixel text-sm">{boon.name}</span>
            <span className="text-sm leading-snug">{boon.desc}</span>
            {dimConcealmentPreview(boon, rank)}
            <span className="mt-auto text-xs text-muted-foreground">
              {boon.tags.join(" · ")}
              {rank > 0
                ? ` · Upgrade · Rank ${rank} → ${rank + 1}`
                : " · Learn · Rank 1"}
            </span>
          </button>
        ))}
      </div>
    </dialog>
  );
}
