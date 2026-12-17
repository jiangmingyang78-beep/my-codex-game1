import { EquipmentTrait, HUD_ENTITY, hudWorld } from "@/core/ecs/hudTraits";
import { publishHudTraits } from "@/core/hud";
import type Phaser from "phaser";
import { syncMuteState } from "../audio/sfx";
import { SCENE } from "../config";
import type { RunSession } from "../session/RunSession";
import { buildCraftView } from "../session/craftView";
import { buildFieldJournal } from "../session/fieldJournal";
import { uiStore } from "../ui/store";
import { toast } from "../ui/toastBridge";
import type { ToastScene } from "./ToastScene";
import type { PlayScreen } from "./bindSceneCommands";

export function enterGameplay(scene: Phaser.Scene): void {
  syncMuteState();
  uiStore.set({
    screen: "playing",
    craft: null,
    boonOffer: null,
    result: null,
    prompt: null,
    nearCamp: false,
    error: null,
    toasts: [],
  });
  toast.clear();
  if (!scene.scene.isActive(SCENE.toast)) scene.scene.launch(SCENE.toast);
  scene.scene.bringToTop(SCENE.toast);
}

export function publishPlayScreen(
  session: RunSession,
  screen: PlayScreen,
): void {
  const journal =
    screen === "paused" && !session.eternal
      ? buildFieldJournal(session.state, session.sys, session.meta.notes)
      : null;
  uiStore.set({ screen, journal });
}

export function refreshSceneCraft(session: RunSession): void {
  uiStore.set({
    craft: buildCraftView(session.state, session.sys),
  });
}

export function publishGameplayHud(
  scene: Phaser.Scene,
  session: RunSession,
): void {
  const { state, sys } = session;
  publishHudTraits(hudWorld, HUD_ENTITY, state, sys);
  if (scene.scene.isActive(SCENE.toast))
    (scene.scene.get(SCENE.toast) as ToastScene).setHudEquipmentCount(
      hudWorld.read(HUD_ENTITY, EquipmentTrait)?.items.length ?? 0,
    );
}

export function publishGameplayResult(session: RunSession): void {
  void Promise.resolve(session.waitForMeta()).then(() => {
    if (uiStore.get().screen === "result")
      uiStore.set({
        result: { ...session.result(), metaUnsaved: session.metaUnsaved },
        prompt: null,
        boonOffer: null,
      });
  });
}

export function clearGameplayToasts(scene: Phaser.Scene): void {
  toast.clear();
  if (scene.scene.isActive(SCENE.toast)) scene.scene.stop(SCENE.toast);
}

export function showGameplayNotice(notice: string | null | undefined): void {
  if (notice) toast.warn(notice, "warn:start_notice");
}
