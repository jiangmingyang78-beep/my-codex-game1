import { chemistryRules as rules } from "./elementAttributes";
import type { ElementGrid } from "./elementGrid";
import { effectAllowed } from "./gas/gameplayEffects";
import { GameplayTags } from "./gas/gameplayTags";
import { isRecord } from "./saveMigration";

export interface ChemistryActor {
  chemistryStatus?: {
    wet: number;
    brittle: number;
    iceContact: boolean;
    wetFrozen: boolean;
  };
}

const WET = "status.wet";
const BRITTLE = "status.brittle";
const shatters = { requires: [BRITTLE] };
const actorTags = new WeakMap<ChemistryActor, GameplayTags>();

export function chemistryTags(actor: ChemistryActor): GameplayTags {
  let tags = actorTags.get(actor);
  if (!tags) {
    tags = new GameplayTags();
    actorTags.set(actor, tags);
  }
  tags.set(WET, (actor.chemistryStatus?.wet ?? 0) > 0);
  tags.set(BRITTLE, (actor.chemistryStatus?.brittle ?? 0) > 0);
  return tags;
}

export function exposeChemistry(
  actor: ChemistryActor,
  grid: ElementGrid,
  x: number,
  y: number,
  dt: number,
  stage: number,
  protectedCell: boolean,
  baseWater: boolean,
  elite = false,
): void {
  const phase = protectedCell ? undefined : grid.chemistry.get(x, y);
  const ice = !!phase && phase.ice > grid.chemistry.time;
  const wet =
    !protectedCell &&
    !ice &&
    (baseWater ||
      grid.surfaceAt(x, y, false) === "water" ||
      (!!phase && phase.steam > grid.chemistry.time));
  if (!actor.chemistryStatus && !wet && !ice) return;
  actor.chemistryStatus ??= {
    wet: 0,
    brittle: 0,
    iceContact: false,
    wetFrozen: false,
  };
  const status = actor.chemistryStatus;
  status.wet = wet ? rules.wetSec : Math.max(0, status.wet - dt);
  status.brittle = Math.max(0, status.brittle - dt);
  if (protectedCell) {
    status.wet = status.brittle = 0;
  }
  if (!status.wet || stage !== rules.frostStage) status.wetFrozen = false;
  if (
    (stage >= rules.frostStage && ice && !status.iceContact) ||
    (stage === rules.frostStage && status.wet > 0 && !status.wetFrozen)
  ) {
    status.brittle = rules.brittleSec * (elite ? rules.eliteBrittleRatio : 1);
    status.wetFrozen = status.wet > 0;
  }
  status.iceContact = ice && stage >= rules.frostStage;
  if (!status.brittle && !status.wet && !status.iceContact)
    actor.chemistryStatus = undefined;
}

export function consumeBrittle(actor: ChemistryActor): boolean {
  const status = actor.chemistryStatus;
  if (!status || !effectAllowed(chemistryTags(actor), shatters)) return false;
  status.brittle = 0;
  return true;
}

export function chemistrySpeed(actor: ChemistryActor, player: boolean): number {
  const status = actor.chemistryStatus;
  if (!status) return 1;
  if (status.brittle > 0) return player ? 1 - rules.playerFrostSlow : 0;
  return status.wet > 0 ? 1 - rules.wetSlow : 1;
}

export function readChemistryStatus(
  raw: unknown,
): ChemistryActor["chemistryStatus"] {
  if (!isRecord(raw)) return;
  const timer = (value: unknown, max: number) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.min(max, value))
      : 0;
  const wet = timer(raw.wet, rules.wetSec);
  const brittle = timer(raw.brittle, rules.brittleSec);
  const iceContact = raw.iceContact === true;
  if (wet || brittle || iceContact)
    return { wet, brittle, iceContact, wetFrozen: raw.wetFrozen === true };
}
