import { EVT } from "@/core/events";
import type { GameplayCues } from "@/core/gas/gameplayCues";
import type { GameEvent } from "@/core/types";
import {
  INK_COMBAT_VFX,
  inkCombatVfx,
  inkGestureVisual,
} from "@/core/vfxBridge";
import type {
  ViewContext,
  ViewFeatureManifest,
} from "@/game/features/viewFeatureRegistry";
import { VISUAL } from "@/game/features/visualAttributes";
import { emitToast } from "@/game/session/eventFeedback";
import { INK_CUE } from "../sim/inkCues";
import { getInkState } from "../sim/inkPolarity";
import { inkResonance } from "../sim/inkResonance";
import { InkHorizonParallax } from "./fx/InkHorizonParallax";
import { InkDissolveSmoke } from "./fx/inkDissolveSmoke";
import { describeInkFeedback } from "./fx/inkEventFeedback";
import { InkVfxAudioController } from "./fx/inkVfxAudio";
import slots from "./slots";
import { InkScrollExport } from "./ui/InkScrollExport";

interface InkView {
  vfx: InkVfxAudioController;
  scroll: InkScrollExport;
  horizon: InkHorizonParallax;
  smoke?: InkDissolveSmoke;
}
const instances = new WeakMap<ViewContext, InkView>();
export const inspectInkView = import.meta.env.DEV
  ? (context: ViewContext) => instances.get(context)
  : undefined;

function bindInkCues(context: ViewContext, cues: GameplayCues) {
  const { session } = context;
  const { vfx, scroll } = instances.get(context)!;
  const feedback = (
    cue: typeof INK_CUE.tier | typeof INK_CUE.seal | typeof INK_CUE.rewrite,
    event: GameEvent,
  ) => {
    const message = describeInkFeedback(cue, event);
    if (message?.toast) emitToast(message.toast);
  };
  cues.on(INK_CUE.tier, (event) => {
    feedback(INK_CUE.tier, event);
    vfx.tierShift(event, session.state);
    if (event.payload.scrollFinalized === true) scroll.seal();
  });
  cues.on(INK_CUE.seal, (event) => {
    feedback(INK_CUE.seal, event);
    vfx.stamp(event);
  });
  const rewrite = (event: GameEvent, flip: boolean) => {
    feedback(INK_CUE.rewrite, event);
    vfx.rewrite(event, session.state, session.sys, flip);
  };
  cues.on(INK_CUE.rewrite, (event) => {
    if (!event.cues?.includes(INK_CUE.flip)) rewrite(event, false);
  });
  cues.on(INK_CUE.flip, (event) => rewrite(event, true));
  for (const cue of INK_COMBAT_VFX)
    cues.on(cue, (event) => {
      const visual = inkCombatVfx(event);
      if (visual) vfx.resonance(visual, inkResonance(session.state).chainCount);
    });
  cues.on(INK_CUE.gesture, (event) => {
    const visual = inkGestureVisual(event);
    if (visual) vfx.gesture(visual);
  });
  cues.on(INK_CUE.rift, (event) => vfx.rift(event, session.state));
  cues.on(INK_CUE.backlash, (event) => vfx.backlash(event, session.state));
  cues.onEvent(EVT.enemyDefeated, () => {
    if (getInkState(session.state).stage === 4) vfx.queueDefeat();
  });
  cues.onEvent(EVT.swing, () => vfx.swing(session.state));
  cues.onEvent(EVT.torchStance, (event) => vfx.stance(event, session.state));
}

const haloAlpha = [1, 1, 0.8, 0.55, 0.22] as const;
const manifest: ViewFeatureManifest = {
  ...slots,
  bindings: {
    C: "step_stage",
    V: "revert_color",
    Z: "toggle_seal",
    R: "reshape_invert",
  },
  visual(state, attribute, base) {
    const { stage, inverted } = getInkState(state);
    switch (attribute) {
      case VISUAL.heroPalette:
        return stage;
      case VISUAL.paletteInverted:
        return +inverted;
      case VISUAL.boldCombat:
        return +(stage > 0);
      case VISUAL.dissolveEnemies:
      case VISUAL.cameraMatte:
        return +(stage === 4);
      case VISUAL.halo:
        return base * haloAlpha[stage];
      default:
        return base;
    }
  },
  mountPostFX(context) {
    const { scene, session, combatFeel, reducedMotion } = context;
    const { world } = session.sys;
    const view: InkView = {
      horizon: new InkHorizonParallax(
        scene,
        world,
        world.arena?.seed ?? session.state.seed,
        reducedMotion,
      ),
      scroll: new InkScrollExport(scene.game, session.state),
      vfx: new InkVfxAudioController(
        scene,
        combatFeel,
        context.flushTerrain,
        reducedMotion,
      ),
    };
    instances.set(context, view);
    return (sec, timeSec, deltaMs, torch) => {
      view.horizon.sync(getInkState(session.state).stage === 4, sec);
      view.smoke?.update(deltaMs);
      view.vfx.update(session.state, session.sys, sec, timeSec, torch);
    };
  },
  bindCues: bindInkCues,
  beforeTerrain(context, events) {
    if (events.some((event) => event.cues?.includes(INK_CUE.rewrite)))
      context.holdTerrain();
  },
  enemyDefeated(context, x, y) {
    if (getInkState(context.session.state).stage !== 4) return;
    const view = instances.get(context)!;
    if (view.vfx.emitDeathSmoke(x, y)) return;
    view.smoke ??= new InkDissolveSmoke(context.scene, context.reducedMotion);
    view.smoke.emit(x, y);
  },
  afterOutput(context) {
    instances.get(context)!.vfx.finishOutput();
  },
  dispose(context) {
    const view = instances.get(context)!;
    view.horizon.destroy();
    view.scroll.destroy();
    view.vfx.destroy();
    view.smoke?.destroy();
    instances.delete(context);
  },
};
export default manifest;
