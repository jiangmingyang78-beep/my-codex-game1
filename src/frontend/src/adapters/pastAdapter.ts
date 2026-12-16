import { createRun } from "@/core/run";
import { encodeRun, parseEnvelope, parseSnapshot } from "@/core/runArchive";
import { getSystems } from "@/core/systems";
import type { Form } from "@/timeline/types";

export function readPast(raw: string) {
  const envelope = parseEnvelope(raw);
  if (!envelope.ok) throw new Error(envelope.reason);
  const parsed = parseSnapshot(envelope, getSystems());
  if (!parsed.ok) throw new Error(parsed.reason);
  const original = envelope.state.hero;
  const { x, y, hp } = parsed.snapshot.hero;
  if (
    !original ||
    typeof original !== "object" ||
    !("x" in original && "y" in original && "hp" in original) ||
    x !== original.x ||
    y !== original.y ||
    hp !== original.hp
  )
    throw new Error("invalid hero checkpoint");
  return parsed.snapshot;
}

export const pastAdapter = {
  create(form: Extract<Form, { era: "past" }>) {
    return encodeRun(createRun({ heroId: form.heroId }), Date.now(), true);
  },
  inspect(raw: string, form: Form) {
    const state = readPast(raw);
    if (
      form.era !== "past" ||
      form.kind !== "hero" ||
      state.heroId !== form.heroId ||
      state.status !== "playing"
    )
      throw new Error("invalid hero");
    const { x, y, hp } = state.hero;
    return { x, y, hp };
  },
};
