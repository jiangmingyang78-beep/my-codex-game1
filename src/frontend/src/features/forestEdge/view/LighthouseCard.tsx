import { lighthouse } from "@/core/features/flags";
import type { Journal } from "@/timeline/events";
import {
  futureEcology,
  initialEcology,
} from "@/timeline/projections/futureEcology";
import { lighthouse as projectBeacon } from "@/timeline/projections/lighthouse";
import { useMemo } from "react";
import { deerLanguage as lang } from "./deerText";

export function LighthouseCard({
  journal,
  presentDay,
}: { journal: Journal; presentDay: number }) {
  const beacon = useMemo(() => {
    if (lighthouse) {
      const { zones } = futureEcology(
        initialEcology(journal.worldId),
        journal,
        presentDay,
      );
      // Physical traces from B4 and F1, independent of player discoveries.
      const records = ["observatory", "fireWatch"] as const;
      return projectBeacon({ lighthouse }, records, zones.valley.cover);
    }
    return null;
  }, [journal, presentDay]);
  if (!beacon) return null;
  const { inscriptions, marks, bothLayers, light } = beacon;
  return (
    <section className="forest-habitat" data-beacon={beacon.beaconId}>
      <svg
        aria-hidden="true"
        viewBox="0 0 40 40"
        width="88"
        height="88"
        style={{ float: "left", marginRight: "0.75rem" }}
        fill="currentColor"
        shapeRendering="crispEdges"
      >
        <path d="M19 1h2v3h4v2h3v2H12V6h3V4h4zM13 8h2v6h10V8h2v6h2v2H11v-2h2z" />
        <path d="M14 16h12l2 16H12z" opacity=".3" />
        <path
          data-light={light}
          opacity={light === "dimmed" ? 0.55 : 1}
          d="M17 9h6v4h-6zM2 10h9v2H2zm27 0h9v2h-9z"
        />
        {inscriptions.map((layer) => (
          <path
            key={layer}
            data-layer={layer}
            d={
              layer === "observatory"
                ? "M19 24h2v2h-2zm-4 3h2v2h-2zm8 0h2v2h-2zm-4 3h2v2h-2z"
                : "M16 18h3v1h-3zm4 0h4v1h-4zm-4 3h5v1h-5zm6 0h2v1h-2z"
            }
          />
        ))}
        <path d="M9 33h7v2H9zm8 0h6v2h-6zm7 0h7v2h-7zM6 36h7v2H6zm8 0h12v2H14zm13 0h7v2h-7z" />
      </svg>
      <h2>{beacon.title[lang]}</h2>
      <p>{beacon.lightDescription[lang]}</p>
      <p>{beacon.foundation[lang]}</p>
      {bothLayers && <p>{bothLayers[lang]}</p>}
      {marks.map((mark, index) => (
        <p key={inscriptions[index]}>{mark[lang]}</p>
      ))}
    </section>
  );
}
