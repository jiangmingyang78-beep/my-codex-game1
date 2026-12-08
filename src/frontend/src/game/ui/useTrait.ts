import { hudWorld } from "@/core/ecs/hudTraits";
import type { TraitDef } from "@/core/ecs/traitWorld";
import { useCallback, useSyncExternalStore } from "react";

export function useTrait<T extends object>(
  entityId: number,
  trait: TraitDef<T>,
): Readonly<T> | null;
export function useTrait<T extends object, K extends keyof T>(
  entityId: number,
  trait: TraitDef<T>,
  field: K,
): T[K] | undefined;
export function useTrait<T extends object, K extends keyof T>(
  entityId: number,
  trait: TraitDef<T>,
  field?: K,
) {
  const subscribe = useCallback(
    (notify: () => void) => hudWorld.subscribe(entityId, trait, notify),
    [entityId, trait],
  );
  const read = useCallback(() => {
    const value = hudWorld.read(entityId, trait);
    return field === undefined ? value : value?.[field];
  }, [entityId, trait, field]);
  return useSyncExternalStore(subscribe, read, read);
}
