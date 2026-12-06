import { nearestInteractable } from "@/systems";
import { contractArchive } from "@/systems/combat/difficultyContracts";
import { skipEternalPrep } from "@/systems/eternal/eternalDirector";
import {
  type LoadoutResult,
  setAllEquipment,
  setLoadoutMode,
  toggleEquipment,
} from "@/systems/eternal/eternalLoadout";
import { playSfx } from "../audio/sfx";
import { createDevCommands } from "../dev/devTools";
import type {
  RunSession,
  SessionOutput,
  StartMode,
} from "../session/RunSession";
import { returnToTitle } from "../session/activeRun";
import { type EternalCommands, bindCommands } from "../ui/commands";
import type { Screen } from "../ui/store";
import { toast } from "../ui/toastBridge";

function createEternalCommands(
  session: RunSession,
  refresh: () => void,
): EternalCommands {
  const { state, sys } = session;
  const apply = (result: LoadoutResult): void => {
    if (result.message) {
      if (result.ok) toast.gain(result.message, `eternal:${result.message}`);
      else toast.warn(result.message, `warn:eternal:${result.message}`);
    }
    playSfx("ui");
    refresh();
  };
  return {
    toggleEquipment: (id) => apply(toggleEquipment(state, sys, id)),
    setLoadoutMode: (mode) => apply(setLoadoutMode(state, sys, mode)),
    selectAllEquipment: () => apply(setAllEquipment(state, sys, true)),
    clearEquipment: () => apply(setAllEquipment(state, sys, false)),
    startCombat: () => {
      skipEternalPrep(state);
      playSfx("ui");
      refresh();
    },
  };
}

export type PlayScreen = Exclude<Screen, "title">;

export interface SceneCommandHooks {
  session: RunSession;
  getScreen(): PlayScreen;
  setScreen(screen: PlayScreen): void;
  openCraft(): void;
  closeCraft(): void;
  refreshCraft(): void;
  quickUse(slot: number): void;
  queueInteract(): void;
  queueAttack(): void;
  present(out: SessionOutput): void;
  syncDevVisuals(): void;
  pushHud(): void;
  toTitleScene(): void;
  restartScene(data: {
    mode: StartMode;
    heroId: string;
    difficultyContractIds?: readonly string[];
  }): void;
}

/** Binds React UI commands to the active GameScene lifecycle; returns the unbind cleanup. */
export function bindSceneCommands(hooks: SceneCommandHooks): () => void {
  const { session } = hooks;
  let leaving = false;
  return bindCommands({
    pause: () => hooks.getScreen() === "playing" && hooks.setScreen("paused"),
    resume: () => hooks.getScreen() === "paused" && hooks.setScreen("playing"),
    save: async () => {
      const result = await session.save();
      if (result.ok) {
        toast.gain("Progress saved", "sys:save");
      } else if (result.reason !== "run_ended") {
        const message =
          result.reason === "stale_tab"
            ? "The Adventure save changed in another tab. Return to the title and continue from the latest save."
            : result.reason === "future_version"
              ? "This Adventure save requires a newer game version."
              : "Could not safely save Adventure progress.";
        toast.error(message, "error:save_failed");
      }
      playSfx("ui");
      return result.ok;
    },
    toTitle: async (discardUnsaved = false) => {
      if (leaving) return false;
      leaving = true;
      const result = discardUnsaved ? null : await session.save();
      if (
        result &&
        !result.ok &&
        session.playing &&
        !session.eternal &&
        hooks.getScreen() === "paused"
      ) {
        leaving = false;
        return false;
      }
      returnToTitle();
      hooks.toTitleScene();
      return true;
    },
    restart: async () => {
      if (leaving) return;
      leaving = true;
      // An Adventure result may still have a clear queued behind a browser lock.
      await session.save();
      hooks.restartScene({
        mode: session.eternal ? "eternal" : "new",
        heroId: session.state.heroId,
        difficultyContractIds: contractArchive(session.state)?.ids,
      });
    },
    viewRecipe: (id) => {
      if (hooks.getScreen() === "craft" && session.markRecipeRead(id)) {
        void session.save();
        hooks.refreshCraft();
      }
    },
    craft: (id, batch) => {
      if (hooks.getScreen() !== "craft") return;
      hooks.present(session.craft(id, batch));
      hooks.refreshCraft();
    },
    quickUse: (slot) => hooks.quickUse(slot),
    interact: () => {
      if (hooks.getScreen() !== "boon") hooks.queueInteract();
    },
    attack: () => {
      if (hooks.getScreen() !== "boon") hooks.queueAttack();
    },
    selectBoon: (id) => {
      if (hooks.getScreen() === "boon") hooks.present(session.selectBoon(id));
    },
    openCraft: () => {
      const near = nearestInteractable(session.state, session.sys);
      if (near?.kind === "campfire") hooks.openCraft();
      else toast.warn("Far from the camp fire", "warn:too_far_camp");
    },
    closeCraft: () => hooks.closeCraft(),
    ...(import.meta.env.DEV && {
      dev: createDevCommands(
        session.state,
        session.sys,
        (out) => hooks.present(out),
        () => hooks.syncDevVisuals(),
      ),
    }),
    ...(session.eternal && {
      eternal: createEternalCommands(session, () => hooks.pushHud()),
    }),
  });
}
