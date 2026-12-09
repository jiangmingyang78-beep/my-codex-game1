import {
  assessHarvest,
  mineralAttributes,
  survivalTileAttributes,
} from "../core/elementAttributes.ts";

export function terrainHarvestWork(resource, type, material, stock, heldItem) {
  const mining = resource.tool === "pick";
  const vajra =
    mining && stock.vajra_rod > 0 && heldItem()?.key === "vajra_rod";
  const upgraded = mining && (stock.copperPick > 0 || vajra);
  const tool = upgraded ? "copperPick" : resource.tool;
  const work = assessHarvest(
    tool,
    material ? mineralAttributes(material) : survivalTileAttributes(type),
  );
  return {
    tool,
    allowed: work.allowed || vajra,
    timeMultiplier: work.timeMultiplier,
    workPerStrike: upgraded ? 2 : 1,
  };
}
