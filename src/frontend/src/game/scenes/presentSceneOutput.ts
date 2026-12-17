import { CAMP_NOTE_TEXT, EVT, getHero } from "@/core";
import { getUnlockDef } from "@/shared/metaUnlocks.js";
import { boonRank } from "@/systems/combat/emberBoons";
import Phaser from "phaser";
import { breadcrumb } from "../diagnostics/report";
import { featureVisual } from "../features/viewFeatureRegistry";
import { VISUAL } from "../features/visualAttributes";
import type { JuiceBus } from "../feedback/juiceBus";
import type { RunSession, SessionOutput } from "../session/RunSession";
import { presentEvents } from "../session/eventFeedback";
import { uiStore } from "../ui/store";
import { toast } from "../ui/toastBridge";
import type { Scenery } from "../world/Scenery";
import type { GameSceneView } from "./GameSceneView";
import type { PlayScreen } from "./bindSceneCommands";

const ADVENTURE_VIEWPORT = { width: 400, height: 225 } as const;
const reportedEvents = new Set<string>([
  EVT.regionEntered,
  EVT.craftDone,
  EVT.campUpgraded,
  EVT.campLit,
  EVT.runEnded,
]);

export function fitAdventureViewport(scale: Phaser.Scale.ScaleManager) {
  const host = scale.parent;
  if (!host) return () => {};
  const { width, height } = ADVENTURE_VIEWPORT;
  const originalMode = scale.scaleMode;
  const originalCenter = scale.autoCenter;
  const fit = () => {
    const available = Math.min(
      host.clientWidth / width,
      host.clientHeight / height,
    );
    if (available <= 0) return;
    const factor = available < 1 ? available : Math.floor(available);
    if (factor === scale.zoom) scale.refresh();
    else scale.setZoom(factor);
  };
  scale.scaleMode = Phaser.Scale.NONE;
  scale.autoCenter = Phaser.Scale.CENTER_BOTH;
  scale.resize(width, height);
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(host);
  return () => {
    observer.disconnect();
    scale.scaleMode = originalMode;
    scale.autoCenter = originalCenter;
    scale.canvas.style.marginLeft = "";
    scale.canvas.style.marginTop = "";
    scale.setParentSize(host.clientWidth, host.clientHeight);
    scale.setZoom(1);
  };
}

/** Calls `onAway` when the tab is hidden or the window loses focus; returns the cleanup. */
export function watchTab(onAway: () => void): () => void {
  const onVisibility = (): void => {
    if (document.hidden) onAway();
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onAway);
  window.addEventListener("pagehide", onAway);
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("blur", onAway);
    window.removeEventListener("pagehide", onAway);
  };
}

export function syncBoonOffer(
  session: RunSession,
  screen: PlayScreen,
  setScreen: (screen: PlayScreen) => void,
  flushKeys: () => void,
): void {
  if (!session.playing) return;
  const { state, sys } = session;
  const progress = state.emberBoons;
  const offer = progress?.offers[0];
  if (offer && progress) {
    setScreen("boon");
    uiStore.set({
      boonOffer: {
        source: offer.source,
        cards: offer.ids.map((id) => ({
          boon: sys.data.emberBoons.get(id)!,
          rank: boonRank(progress, id),
        })),
      },
    });
  } else if (screen === "boon") {
    flushKeys();
    uiStore.set({ boonOffer: null });
    setScreen("playing");
  }
}

function handleOutput(
  out: SessionOutput,
  session: RunSession,
  scenery: Scenery,
  hooks: { openCraft(): void; ended(): void },
  juice: JuiceBus,
): void {
  const { events } = out;
  if (events.length === 0) return;
  presentEvents(events, session.sys, juice);
  scenery.emit(events);
  for (const e of events) {
    if (reportedEvents.has(e.type)) breadcrumb(`Game event ${e.type}`);
    if (e.type === EVT.openCraft) hooks.openCraft();
    else if (e.type === EVT.runEnded) hooks.ended();
  }
  if (out.autosaved) {
    void out.autosaved.then((result) => {
      if (result.ok && session.playing)
        toast.info("Automatically archived", "sys:autosave");
    });
  }
  if (out.metaSaved) {
    void out.metaSaved.then((ok) => {
      if (!ok && session.playing)
        toast.warn(
          "Device progress not saved. Save again to retry.",
          "warn:meta",
        );
    });
  }
  for (const id of out.unlockedNotes)
    toast.gain(
      `Camp notebooks: ${CAMP_NOTE_TEXT[id]?.title ?? id}`,
      `note:${id}`,
    );
  for (const id of out.unlockedHeroes) {
    const hero = getHero(session.sys.data, id);
    toast.gain(`Hero unlocked: ${hero.name} · ${hero.epithet}`, `hero:${id}`);
  }
  for (const id of out.unlockedCrossMode) {
    const rule = getUnlockDef(id);
    if (rule) toast.gain(`Unlocked in Survival: ${rule.title}`, `cross:${id}`);
  }
}

export function presentSceneOutput(
  view: GameSceneView,
  session: RunSession,
  out: SessionOutput,
  hooks: {
    openCraft(): void;
    ended(): void;
    syncBoonOffer(): void;
    isResult(): boolean;
  },
  preHero?: { x: number; y: number },
): void {
  if (out.events.length) void view.anchor?.present(out.events);
  view.features.beforeTerrain(out.events);
  handleOutput(out, session, view.scenery, hooks, view.juice);
  if (
    out.events.some(
      (event) =>
        event.type === EVT.boonOffered || event.type === EVT.boonSelected,
    )
  )
    hooks.syncBoonOffer();
  view.processCombatEvents(out.events);
  view.features.present(out.events);
  if (!hooks.isResult()) view.iceImpacts.emit(out.events);
  const riposte = out.events.some(
    (event) => event.type === EVT.COMBAT_RIPOSTE_STRIKE,
  );
  for (const event of out.events) {
    if (event.type === EVT.swing && !riposte)
      view.combatMotion.triggerHeroSlash(session.state, session.sys);
    if (
      event.type === EVT.torchStance &&
      (event.payload.stance === "flare" || event.payload.stance === "dim") &&
      event.x !== null &&
      event.y !== null
    )
      view.torchStancePulse.start(event.payload.stance, event.x, event.y);
    if (event.type !== EVT.COMBAT_RIPOSTE_STRIKE) continue;
    const { dirX, dirY, rangePx } = event.payload;
    if (
      typeof dirX === "number" &&
      typeof dirY === "number" &&
      typeof rangePx === "number"
    ) {
      view.combatMotion.triggerCounterThrust(
        event.x ?? session.state.hero.x,
        event.y ?? session.state.hero.y,
        dirX,
        dirY,
        rangePx,
        view.entities.hero,
        preHero,
        featureVisual(session.state, VISUAL.boldCombat) > 0,
      );
    }
  }
}
