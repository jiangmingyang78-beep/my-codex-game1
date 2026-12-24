import { climateForDay } from "../core/cyclePressureSystem";
import { currentFolklore } from "../systems/myth/folkloreWeather";
import { toriiWardAt } from "../systems/myth/mythAutomation";
import {
  hasSacredInfluence,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees";
import { entryImports } from "./survivalEntryImports.js";
import { stateView, wireDeps } from "./survivalWireHelper.js";

const { SIZE, createSurvivalCombat } = entryImports;

export function wireSurvivalCombat(run) {
  const combatState = stateView(run, {
    pointerPress: () => run.getPointerPress(),
    craftJob: () => run.getCraftJob(),
  });
  const fwd = [
    "startAction",
    "rect",
    "renderHud",
    "setMessage",
    "say",
    "finish",
    "interactCell",
    "heldTool",
    "cultivatedAt",
    "actSurvival",
    "tapTerrain",
    "attackToward",
    "worldCell",
    "sameTile",
    "dropGroundItems",
  ];
  Object.assign(
    run,
    createSurvivalCombat(
      wireDeps(run, fwd, {
        getState: () => combatState,
        sacredWardAt: (enemy) => {
          if (!run.survival) return false;
          const { x, y } = run.worldCell(enemy);
          const trees = trackedSacredTrees(run.plantRegistry, run.survival.age);
          return hasSacredInfluence(trees, x, y, "wardRadius");
        },
        toriiAtEnemy: (enemy, shadow) => {
          const { survival, dailyClock } = run;
          if (!survival) return;
          const day = dailyClock.day;
          if (
            !shadow &&
            (climateForDay(day).hazard ||
              currentFolklore(survival.myth, survival.age)?.id !==
                "hyakki_mist")
          )
            return;
          return toriiWardAt(
            survival.myth,
            enemy.x / SIZE - 0.5,
            enemy.y / SIZE - 0.5,
            day,
          );
        },
        onDefeated: () => {
          run.defeated++;
        },
        setFlash: (value) => {
          run.flash = value;
        },
        clearAttackBuffer: () => {
          run.attackBuffer = 0;
        },
      }),
    ),
  );
}
