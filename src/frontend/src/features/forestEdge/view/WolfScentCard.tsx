import { wolfEcology } from "@/timeline/projections/wolfEcology";
import { useEffect, useRef } from "react";
import { deerLanguage } from "./deerText";
import {
  type ScentSnapshot,
  cellSize,
  paintWolfScent,
} from "./wolfScentPainter";
import { wolfScentText } from "./wolfScentText";

type Props = Readonly<{
  flags: Parameters<typeof wolfEcology>[0];
  history: Parameters<typeof wolfEcology>[1];
  scentField: ScentSnapshot;
}>;

export function WolfScentCard({ flags, history, scentField }: Props) {
  const range = wolfEcology(flags, history);
  if (!range) return null;
  return <ScentView field={scentField} range={range} />;
}

function ScentView({
  field,
  range,
}: {
  field: ScentSnapshot;
  range: NonNullable<ReturnType<typeof wolfEcology>>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // The session can advance the same field in place between parent renders.
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) paintWolfScent(ctx, field, range);
  });
  const text = wolfScentText[deerLanguage];
  return (
    <section className="forest-habitat">
      <h2>{text.title}</h2>
      <canvas
        ref={canvas}
        width={field.width * cellSize}
        height={field.height * cellSize}
        style={{ width: "100%", height: "auto" }}
        aria-label={text.legend}
      />
      <p>{text.legend}</p>
      <p>{text.past}</p>
      <p>{text.future}</p>
    </section>
  );
}
