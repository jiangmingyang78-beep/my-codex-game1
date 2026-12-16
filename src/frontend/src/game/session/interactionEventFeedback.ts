import {
  EVT,
  type GameEvent,
  type RecipeDef,
  type Systems,
  itemName,
  reasonMessage,
} from "@/core";
import type { Feedback } from "./pressureEventFeedback";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function describeInteractionFeedback(
  e: GameEvent,
  sys: Systems,
): Feedback | null {
  const p = e.payload;
  switch (e.type) {
    case EVT.collected:
    case EVT.itemPicked: {
      const isPickup = e.type === EVT.itemPicked;
      // Collection has been triggered by a lull in Xerox and only ground drops are carried with Id
      if (isPickup && !("pickupId" in p)) return null;
      const itemId = text(p.itemId);
      return {
        toast: {
          kind: "loot",
          itemId,
          label: itemName(sys.data, itemId),
          delta: Number(p.count) || 1,
        },
        sfx: isPickup ? "pickup" : "gather",
      };
    }
    case EVT.pickupRefused:
    case EVT.useRefused:
    case EVT.interactRefused:
    case EVT.gateRefused:
    case EVT.craftRefused: {
      const reason = text(p.reason);
      const groundItem =
        e.type === EVT.pickupRefused &&
        p.groundLoot === true &&
        reason === "inventory_full"
          ? sys.data.items.get(text(p.itemId))
          : undefined;
      return {
        toast: {
          kind: "warn",
          label: groundItem
            ? `${groundItem.name} ×${p.count} on the ground. Make room for ${p.shortfall} more.`
            : text(p.message) || reasonMessage(reason),
          key: groundItem
            ? `warn:ground:${groundItem.id}:${p.count}:${p.shortfall}`
            : reason
              ? `warn:${reason}`
              : undefined,
        },
      };
    }
    case EVT.itemUsed: {
      const itemId = text(p.itemId);
      return {
        toast: {
          kind: "info",
          label: `Used ${itemName(sys.data, itemId)}`,
          key: `use:${itemId}`,
        },
        sfx: "pickup",
      };
    }
    case EVT.craftDone: {
      const recipeId = text(p.recipeId);
      const output = p.output as RecipeDef["output"] | undefined;
      // The upgrade event already has the useful receipt for this action.
      if (output?.type === "camp_level") return { sfx: "craft" };
      const item = output?.type === "item" ? output : null;
      const label = item
        ? `Crafted ${itemName(sys.data, item.id)} ×${item.count}`
        : `Crafted: ${sys.data.recipes.get(recipeId)?.name ?? "Item"}`;
      return {
        toast: {
          kind: "gain",
          label,
          key: item ? `craft:${recipeId}:${item.count}` : `craft:${recipeId}`,
        },
        sfx: "craft",
      };
    }
    case EVT.campUpgraded: {
      const level = Number(p.level);
      return {
        toast: {
          kind: "gain",
          label: `Campfire upgraded to Level ${level}. The light reaches farther.`,
          key: `camp:upgrade:${level}`,
        },
      };
    }
    case EVT.campLit:
      if (p.kind === "barrel_blast") return { sfx: "hit" };
      return {
        toast: {
          kind: "gain",
          label:
            p.objectId === sys.data.worldObjects.finalBeaconId
              ? "The Ridge Beacon is lit"
              : "Fire station lit. The light radius has permanently expanded.",
          key: "camp:lit",
        },
        sfx: "craft",
      };
    case EVT.gateOpened: {
      const regionId = text(p.regionId);
      return {
        toast: {
          kind: "gain",
          label: `Gate opened: ${sys.data.regions.get(regionId)?.name ?? regionId}`,
          key: `gate:${regionId}`,
        },
      };
    }
    default:
      return null;
  }
}
