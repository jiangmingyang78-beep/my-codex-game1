import type { Ecology } from "@/timeline/projections/futureEcology";
import { useState } from "react";
import {
  type Posture,
  birdCanopy,
  perches,
  postures,
} from "./birdCanopyPainter";
import { canopyText } from "./birdCanopyText";
import { deerLanguage } from "./deerText";

type Props = {
  snapshot: Ecology;
  flags?: { readonly bird: boolean };
  lang?: keyof typeof canopyText;
};

const marks = {
  lighthouse:
    "M207 44h16l-8-7zM209 46h3v7h6v-7h3v7h3v3h-18v-3h3zM209 58h12l3 20h-18zM203 80h24v3h-24z",
  stoneRing:
    "M128 83h4v8l7 4h-6l-3-2-3 2h-6l7-4zM114 92h5v4h-5zm5-5h6v3h-6zm16 0h6v3h-6zm6 5h5v4h-5zm-5 6h6v3h-6zm-9 1h6v3h-6zm-9-1h6v3h-6z",
};
const wings = "M-9-7h5l4 4 4-4h5L3-2 1 1h-2l-2-3z";

export function BirdCanopyCard({
  snapshot,
  flags = { bird: false },
  lang = deerLanguage,
}: Props) {
  const [posture, setPosture] = useState<Posture>("perched");
  const scene = birdCanopy(flags, snapshot, posture);
  if (!scene) return null;
  const t = canopyText[lang];
  const { position, flock } = scene;
  return (
    <section className="forest-habitat" lang={lang}>
      <h2>{t.title}</h2>
      <div className="forest-clock">
        {postures.map((mode) => (
          <button
            type="button"
            key={mode}
            aria-pressed={mode === posture}
            onClick={() => setPosture(mode)}
          >
            {t[mode]}
          </button>
        ))}
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 240 108"
        width="100%"
        fill="currentColor"
        shapeRendering="crispEdges"
      >
        <path
          fill="oklch(0.25 0.04 260)"
          d="M0 88L66 31l60 45 44-19 70 30v21H0z"
        />
        {scene.crowns.map((x) => (
          <path
            key={x}
            transform={`translate(${x} 62)`}
            fill="var(--forest-line)"
            d="M-2 0h4v18h-4zM-10 2v-9h4v-6H6v6h4v9z"
          />
        ))}
        <path
          d="M18 101V76h4v10l20-9V64h4v16L22 90v11z"
          fill="oklch(var(--border))"
        />
        {perches.map(({ x, y }) => (
          <rect
            fill="oklch(var(--border))"
            key={x}
            x={x - 12}
            y={y}
            width="20"
            height="3"
          />
        ))}
        <polyline
          points={scene.points}
          fill="none"
          stroke="oklch(0.82 0.07 230)"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <g transform={`translate(${flock.join(" ")})`}>
          <path d={wings} />
          <path d={wings} transform="translate(-12 -7) scale(.6)" />
          <path d={wings} transform="translate(12 -7) scale(.6)" />
        </g>
        <path
          transform={`translate(${position.x} ${position.y})`}
          d={position.snapped ? "M-8-2l5-4h3v-4h5v3l4 2H5L2-1v1h-5v-2z" : wings}
        />
        {scene.landmarks.map((id) => (
          <path key={id} data-landmark={id} d={marks[id]} />
        ))}
      </svg>
      <p aria-live="polite">
        {t[posture]} · {scene.route.map((stop) => t[stop]).join(" → ")}
      </p>
      <p>{t.past}</p>
      <p>{scene.crowns.length > 0 ? t.future : t.openValley}</p>
      <p>{t.wind}</p>
    </section>
  );
}
