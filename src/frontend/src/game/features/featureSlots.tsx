import { simFeatures } from "@/core/features/featureRegistry";
import { Fragment, type ReactNode } from "react";

interface ViewSlots {
  id: string;
  hudSlot?: () => ReactNode;
  resultSlot?: () => ReactNode;
}

const slots = Object.values(
  import.meta.glob<ViewSlots>("../../features/*/view/slots.tsx", {
    eager: true,
    import: "default",
  }),
);

export function FeatureHudSlots() {
  return slots.map(
    ({ id, hudSlot }) =>
      simFeatures.has(id) &&
      hudSlot && <Fragment key={id}>{hudSlot()}</Fragment>,
  );
}

export function FeatureResultSlots() {
  return slots.map(
    ({ id, resultSlot }) =>
      simFeatures.has(id) &&
      resultSlot && <Fragment key={id}>{resultSlot()}</Fragment>,
  );
}
