// Preset names keep the definition independent of the renderer and audio engine.
export type FormDef = Readonly<{
  id: string;
  physicsLayer: "ground" | "air";
  colliders: readonly string[];
  senses: readonly string[];
  camera: string;
  palette: string;
  audioBus: string;
  observableVars: readonly string[];
}>;

// Session only. Timeline routes and travel receipts remain separate.
export type FormState = "deer" | "wolf" | "transitioning";

export function canTransitionForm(from: FormState, to: FormState): boolean {
  if (from === "transitioning") return to === "deer" || to === "wolf";
  return (from === "deer" || from === "wolf") && to === "transitioning";
}
