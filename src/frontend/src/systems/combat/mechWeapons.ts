import type { ContentFlags } from "@/core/features/flags";
import { applyModifier } from "@/core/gas/gameplayEffects";
import { type MechWeapon, checkMechWeapons } from "@/core/schema/mechWeapons";
import { list, number, positive } from "@/core/schemaChecks";
import data from "@/data/abilities/mechWeapons.json";
import { type Journal, progressOf, verifiedEvents } from "@/timeline/events";
import { fields, id, immutable, sameData } from "@/timeline/records";

function definitions(value: unknown) {
  checkMechWeapons(value, "abilities/mechWeapons.json");
  return immutable(value);
}
let weapons: readonly MechWeapon[] | undefined;

export function mechWeapon(flags: ContentFlags, key: MechWeapon["id"]) {
  if (!flags.mechWeapon) return null;
  weapons ??= definitions(data);
  return weapons.find((weapon) => weapon.id === key) ?? null;
}

// The caller supplies confirmed evidence, never a pending proposal.
export function migrationPath(
  flags: ContentFlags,
  world: Journal,
  night: boolean,
  confirmedTag: string | null,
) {
  const wick = mechWeapon(flags, "emberWick");
  return wick?.id === "emberWick" &&
    night &&
    progressOf(world).activeForm.era === "future" &&
    confirmedTag === wick.token.tag
    ? wick.futureNightView
    : null;
}

export function cappedMultiplier(factors: readonly number[], cap: number) {
  number(1)(cap, "cap");
  list(positive, 0, 3)(factors, "modifiers");
  let product = 1;
  for (const factor of factors) {
    product = Math.min(cap, applyModifier(product, "multiply", factor));
  }
  return product;
}

type Request = Readonly<{
  intentId: string;
  commandId: string;
  worldId: string;
  txId: string;
  parentEventId: string;
  weaponId: MechWeapon["id"];
  kind: "use" | "damage";
}>;

// Replay one batch against a fixed snapshot. IDs belong to pending proposals,
// never to journal events. No dispatch, settlement, RNG or receipt storage.
export function previewIntents(
  flags: ContentFlags,
  world: Journal,
  requests: readonly Request[],
) {
  if (!flags.mechWeapon) return null;
  const events = verifiedEvents(world);
  const progress = progressOf(world);
  const trip = progress.receipts.at(-1)?.request;
  const seen = new Map<string, Request>();
  const pending = [];
  for (const request of requests) {
    fields(
      request,
      "intentId commandId worldId txId parentEventId weaponId kind",
    );
    const { intentId, commandId, worldId, txId, parentEventId } = request;
    id(worldId);
    id(txId);
    id(parentEventId);
    id(intentId);
    id(commandId);
    if (
      commandId !== `mech:${intentId}:0` ||
      events.some((event) => event.commandId === commandId)
    )
      throw new Error("commandId conflict");
    const prior = seen.get(intentId);
    if (prior) {
      if (!sameData(prior, request)) throw new Error("intentId conflict");
      continue;
    }
    if (worldId !== world.worldId) throw new Error("wrong world");
    seen.set(intentId, request);
    const weapon = mechWeapon(flags, request.weaponId);
    if (!weapon || (request.kind !== "damage" && request.kind !== "use"))
      throw new Error("invalid ability");
    // No first-wave weapon deals damage, even in Adventure.
    if (request.kind === "damage" || weapon.verb === "listen") continue;
    const parent = events.find((event) => event.eventId === parentEventId);
    if (
      progress.activeForm.era !== weapon.era ||
      parent?.kind !== "present.descent" ||
      parent.commandId !== txId ||
      trip?.txId !== txId
    )
      throw new Error("missing active past descent");
    pending.push({
      intentId,
      commandId,
      worldId,
      txId,
      parentEventId,
      weaponId: weapon.id,
      verb: weapon.verb,
      anchor: weapon.anchor,
      action: weapon.id === "canalHook" ? weapon.action : weapon.token.tag,
    });
  }
  return pending;
}
