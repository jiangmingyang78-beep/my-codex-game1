import type tiles from "@/data/tiles.json";
import type { DropDef } from "./dataTypes";

export type TileId = keyof typeof tiles;
export interface TileDef {
  readonly id: TileId;
  readonly code: number;
}

export interface CampfireEventDef {
  readonly id: string;
  readonly kind: "memory" | "traveler";
  readonly text: string;
  readonly speaker?: string;
  readonly when?: "night";
}

export type LootTableDef =
  | {
      readonly id: string;
      readonly kind: "independent";
      readonly entries: readonly Readonly<DropDef>[];
    }
  | {
      readonly id: string;
      readonly kind: "weighted";
      readonly entries: readonly {
        readonly itemId: string;
        readonly weight: number;
        readonly note?: boolean;
      }[];
    };
