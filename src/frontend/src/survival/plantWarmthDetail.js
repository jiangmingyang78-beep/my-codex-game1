export function plantWarmthDetail(value, warm, plant) {
  const multiplier = `×${Number(value.toFixed(2))}`;
  if (plant.stage === 2) return multiplier;
  const heat = warm ? " · Protected by nearby heat" : "";
  const buff =
    plant.frostProofSec > 0
      ? ` · Frost protection: ${Math.ceil(plant.frostProofSec)} s left`
      : "";
  return multiplier + heat + buff;
}
