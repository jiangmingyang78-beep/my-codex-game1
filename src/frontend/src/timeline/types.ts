import type { RelicAction } from "./relics";

type HeroId =
  | "lin_tinder"
  | "gale_smith"
  | "suheng_herb"
  | "corvus_hunt"
  | "alvin_scribe";

type Present = Readonly<{
  era: "present";
  kind: "survivor";
  heroId?: never;
}>;
export type Past = Readonly<{ era: "past"; kind: "hero"; heroId: HeroId }>;
type Future = Readonly<{ era: "future"; kind: "deer"; heroId?: never }>;
export type Form = Present | Past | Future;
export type Route = Readonly<
  | { activeForm: Present; targetForm: Past | Future }
  | { activeForm: Past | Future; targetForm: Present }
>;

export type DeviceProgress = Readonly<{
  metaUnlocks: readonly string[];
  unlockedHeroes: readonly HeroId[];
}>;

export type VisualEchoTargetId = "canal" | "grove";
export type VisualEchoVariant = "baseline" | "restored" | "damaged";
export type VisualEchoDelta = Readonly<
  Partial<Record<VisualEchoTargetId, VisualEchoVariant>>
>;

export type Zone = "valley" | "ridge";
export type Landmark = "canal" | "grove";
export type Descent = Readonly<{
  txId: string;
  route: Route;
  relic?: RelicAction;
}>;
export type AnchorAction =
  | "past.silt_cleared"
  | "past.wick_lit"
  | "present.route_started"
  | "present.wick_confirmed";
type Action =
  | {
      kind: AnchorAction;
      parentEventId: string;
      amount?: never;
      landmark?: never;
    }
  | {
      kind: "past.knowledge_discovered";
      knowledgeId: "sluice";
      visualEcho: { readonly canal: "damaged" };
      amount?: never;
      landmark?: never;
    }
  | {
      kind: "present.landmark_built_or_repaired";
      landmark: "canal";
      visualEcho: { readonly canal: "restored" };
      amount?: never;
    }
  | {
      kind: "present.dais_repaired" | "present.day";
      amount?: never;
      landmark?: never;
    }
  | { kind: "past.repair"; landmark: Landmark; amount?: never }
  | { kind: "present.replant"; amount: number; landmark?: never }
  | { kind: "present.fell"; amount: number; landmark?: never }
  | { kind: "future.observe"; landmark: Landmark; amount?: never };

export type Command = Readonly<
  (Action & { zone: Zone; era?: never }) & {
    worldId: string;
    commandId: string;
    presentDay: number;
    parentEventId?: string;
    timestamp?: number;
  }
>;
// Only the journal creates validated events. Command is the untrusted input type.
declare const verified: unique symbol;
type Positive = number & { readonly [verified]: "positive" };
type Envelope = Readonly<{
  worldId: string;
  commandId: string;
  presentDay: Positive;
  eventId: string;
  seq: Positive;
  era?: never;
}>;
type Transfer = {
  [E in Form["era"]]: Readonly<{
    kind: `${E}.descent`;
    request: Descent & {
      readonly route: Route & {
        readonly activeForm: Extract<Form, { era: E }>;
      };
    };
    amount?: never;
    landmark?: never;
  }>;
}[Form["era"]];
export type CausalEvent = Envelope &
  (
    | (Command & { readonly amount?: Positive })
    | Transfer
    | Readonly<{ kind: "present.expand"; capacity: 2 | 3 }>
  );

export type Slot = 0 | 1 | 2;
export type CrossEraRelic = Readonly<{
  instanceId: string;
  itemId: string;
  stage: "acquired" | "transformed";
}>;
export type SlotInput = Readonly<Partial<Record<Slot, CrossEraRelic>>>;
export type RelicSlots = SlotInput & { readonly [verified]: "slots" };
