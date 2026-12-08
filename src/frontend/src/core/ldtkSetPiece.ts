import levels from "@/data/encounterLevels.json";
import type {
  EncounterSetPieceSchema,
  StampableSetPiece,
} from "@/systems/world/setPieceStamp";

interface LdtkField {
  __identifier: string;
  __value: unknown;
}

interface LdtkEntity {
  __identifier: string;
  __grid: [number, number];
  px: [number, number];
  width: number;
  height: number;
  fieldInstances: LdtkField[];
}

interface LdtkLayer {
  __identifier: string;
  __type: "IntGrid" | "Entities" | "Tiles" | "AutoLayer";
  __cWid: number;
  __cHei: number;
  __gridSize: number;
  intGridCsv?: number[];
  entityInstances?: LdtkEntity[];
}

export interface LdtkProjectJson {
  levels: {
    identifier: string;
    pxWid: number;
    pxHei: number;
    layerInstances?: LdtkLayer[];
  }[];
}

export function ldtkField<T>(entity: LdtkEntity, name: string, fallback: T): T {
  const hit = entity.fieldInstances.find((f) => f.__identifier === name);
  return hit && hit.__value !== null && hit.__value !== undefined
    ? (hit.__value as T)
    : fallback;
}

/** @public SurvivalTerrain uses the survival tile catalogue (IntGrid = tile + 1). */
export function setPieceFromLdtk(
  project: LdtkProjectJson,
  ref: string,
): StampableSetPiece {
  const layers = project.levels.find(
    (l) => l.identifier === ref,
  )?.layerInstances;
  const ground = layers?.find(
    (l) => l.__identifier === "SurvivalTerrain" && l.__type === "IntGrid",
  );
  const actors = layers?.find(
    (l) => l.__identifier === "Entities" && l.__type === "Entities",
  )?.entityInstances;
  if (!ground?.intGridCsv || !actors)
    throw new Error(`The \`least-structured'is missing: ${ref}`);
  const { __cWid: w, __cHei: h, intGridCsv: csv } = ground;
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    w > 15 ||
    h > 15 ||
    csv.length !== w * h ||
    csv.some((n) => !Number.isInteger(n) || n < 1 || n > 10)
  )
    throw new Error(`The \`doltk' is not a valid terrain: ${ref}`);
  const stamp: StampableSetPiece = {
    footprint: { w, h },
    tiles: Array.from({ length: h }, (_, y) =>
      csv
        .slice(y * w, (y + 1) * w)
        .map((n) => n - 1)
        .join(""),
    ),
    props: [],
    entities: [],
  };
  for (const e of actors) {
    const [x, y] = e.__grid;
    if (e.__identifier === "Prop")
      stamp.props.push({
        x,
        y,
        kind: ldtkField(e, "kind", ""),
        interactive: ldtkField(e, "interactive", false),
      });
    else if (e.__identifier === "Plant" || e.__identifier === "Enemy")
      stamp.entities.push({
        x,
        y,
        kind: e.__identifier.toLowerCase(),
        ref: ldtkField(e, "ref", ""),
      });
    else throw new Error(`Unknown surprise entity: ${e.__identifier}`);
  }
  return stamp;
}

export function resolveEncounter(
  piece: EncounterSetPieceSchema,
  project = levels as unknown as LdtkProjectJson,
): EncounterSetPieceSchema {
  if (!piece.ldtkLevelRef) return piece;
  const stamp = setPieceFromLdtk(project, piece.ldtkLevelRef);
  if (
    stamp.footprint.w !== piece.footprint.w ||
    stamp.footprint.h !== piece.footprint.h
  )
    throw new Error(`The LTtk layout does not match the template: ${piece.id}`);
  return { ...piece, ...stamp };
}
