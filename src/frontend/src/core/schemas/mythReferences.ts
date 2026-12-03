import survivalSounds from "@/data/survivalSfx.json";
import { index, reference } from "../dataReferences";
import type { dataFiles } from "../gameData";
import { invalid } from "../schemaChecks";

type Files = Pick<
  typeof dataFiles,
  | "mythTrees"
  | "mythEvents"
  | "mythEquipment"
  | "mythFacilities"
  | "survivalCatalog"
>;

export function validateMythReferences(
  files: Files,
  items: ReadonlyMap<string, unknown>,
  stock: ReadonlySet<string>,
) {
  const builds = new Set(
    Object.values(files.survivalCatalog)
      .flat()
      .filter((row) => row[1] === "build")
      .map((row) => row[2]),
  );
  const item = { has: (id: string) => items.has(id) && stock.has(id) };
  for (const table of [
    "mythTrees",
    "mythEvents",
    "mythEquipment",
    "mythFacilities",
  ] as const) {
    index<{ id: string }>(files[table], (row) => row.id, `${table}.json`);
  }

  files.mythTrees.forEach((row, i) => {
    const path = `mythTrees.json[${i}]`;
    if (row.seedItemId) reference(item, row.seedItemId, `${path}.seedItemId`);
    if (row.effect.offering)
      reference(item, row.effect.offering, `${path}.effect.offering`);
    if (
      (row.effect.minDistance ?? 0) >
      (row.effect.maxDistance ?? Number.POSITIVE_INFINITY)
    )
      invalid(`${path}.effect.maxDistance`, "maximum below minimum");
    row.drops.forEach((drop, j) =>
      reference(item, drop.itemId, `${path}.drops[${j}].itemId`),
    );
  });
  files.mythEvents.forEach((row, i) => {
    if (row.effect && !Object.hasOwn(survivalSounds, row.effect.cue))
      invalid(`mythEvents.json[${i}].effect.cue`, "unknown synthesized cue");
    row.rewards?.forEach((reward, j) =>
      reference(
        item,
        reward.itemId,
        `mythEvents.json[${i}].rewards[${j}].itemId`,
      ),
    );
  });
  files.mythEquipment.forEach((row, i) => {
    const path = `mythEquipment.json[${i}]`;
    reference(item, row.id, `${path}.id`);
    if (row.parameters.fuelItemId)
      reference(
        item,
        row.parameters.fuelItemId,
        `${path}.parameters.fuelItemId`,
      );
  });
  files.mythFacilities.forEach((row, i) => {
    const path = `mythFacilities.json[${i}]`;
    const spec = row.parameters;
    reference(builds, row.id, `${path}.id`);
    if (spec.offering)
      reference(item, spec.offering, `${path}.parameters.offering`);
    if (spec.chargeItemId)
      reference(item, spec.chargeItemId, `${path}.parameters.chargeItemId`);
    if ((spec.minSpan ?? 0) > (spec.maxSpan ?? Number.POSITIVE_INFINITY))
      invalid(`${path}.parameters.maxSpan`, "maximum below minimum");
    spec.offerings?.forEach((cost, j) => {
      const field = `${path}.parameters.offerings[${j}]`;
      if (typeof cost === "string") {
        reference(stock, cost, field);
        return;
      }
      if (Object.keys(cost).length === 0)
        invalid(field, "expected an offering");
      for (const id of Object.keys(cost))
        reference(stock, id, `${field}.${id}`);
    });
    if (spec.output) {
      const field = `${path}.parameters.output`;
      if (Object.keys(spec.output).length === 0)
        invalid(field, "expected an output");
      for (const id of Object.keys(spec.output))
        reference(item, id, `${field}.${id}`);
    }
  });
}
