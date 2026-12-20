import { ancientTree } from "@/core/features/flags";
import type { Journal } from "@/timeline/events";
import { ancientTree as projectTree } from "@/timeline/projections/ancientTree";
import {
  futureEcology,
  initialEcology,
} from "@/timeline/projections/futureEcology";
import { useMemo } from "react";
import { deerLanguage } from "./deerText";

export function AncientTreeCard({
  journal,
  presentDay,
}: { journal: Journal; presentDay: number }) {
  // Use valley cover, not the mature shelterbelt seed or the local deer clock.
  const tree = useMemo(() => {
    const ecology = futureEcology(
      initialEcology(journal.worldId),
      journal,
      presentDay,
    );
    return projectTree(ecology, { ancientTree });
  }, [journal, presentDay]);
  if (!tree) return null;
  const { variant, title, description } = tree;
  return (
    <section className="forest-habitat" data-variant={variant}>
      <svg
        aria-hidden="true"
        viewBox="0 0 40 40"
        width="72"
        height="72"
        style={{ float: "left", marginRight: "0.75rem" }}
        fill="currentColor"
        shapeRendering="crispEdges"
      >
        <path d="M17 32h6l-1-10 8-7v-4h-2v3l-7 5-1-9h-2v8l-7-5v-3H9v5l9 8zM18 29l-7 4h5l4-2 5 2h5l-8-4z" />
        <path d="M23 4H12v3H7v4H3v5h4v2h7v-3h4v-3h5z" opacity=".7" />
        {variant !== "halfDry" && (
          <path d="M23 6h6v3h5v3h3v5h-6v2h-5v-4h-5v-5h2z" opacity=".7" />
        )}
        <path
          d="M8 31l5-2h14l5 2 2 3-6 2H12l-6-2z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="3 1.5"
        />
        {variant === "seedlings" && (
          <path d="M5 31v-5H2v-3h3v2h2v-2h3v3H7v5zm27 0v-5h-3v-3h3v2h2v-2h3v3h-3v5z" />
        )}
      </svg>
      <h2>{title[deerLanguage]}</h2>
      <p>{description[deerLanguage]}</p>
    </section>
  );
}
