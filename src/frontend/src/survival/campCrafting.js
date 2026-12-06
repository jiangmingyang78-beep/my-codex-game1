import { campProjects } from "../systems/survival/campProjects.ts";
import { encounterById } from "../systems/survival/encounterPlan.ts";
import { packRules } from "../systems/survival/facilities.ts";
import { craftQuantity } from "../systems/survival/packStorage.ts";
import { point } from "./config.js";
import { itemArt } from "./itemSprites.js";
import { materialShortfall } from "./materialShortfall.js";
import { withSaveWarning } from "./saveWarning.js";

const craftFrames = [
  [-7, 7, 0],
  [-4, 4, 0],
  [-1, 1, 1],
  [0, 0, 2],
  [0, 0, 3],
];
const craftFrameCount = craftFrames.length;

function createCampCraftPreview(p, recipes) {
  return function drawCraftPreview(id, index) {
    p.clearRect(0, 0, 48, 28);
    p.fillStyle = "#27363e";
    p.fillRect(4, 21, 40, 3);
    p.fillStyle = "#6a5241";
    p.fillRect(8, 19, 32, 3);
    if (!id) {
      p.fillStyle = "#88725c";
      p.fillRect(17, 11, 14, 2);
      p.fillRect(23, 8, 2, 8);
      return;
    }
    if (index >= craftFrames.length) {
      p.drawImage(itemArt[id].image, 18, 5);
      p.fillStyle = "#f4cb84";
      p.fillRect(13, 10, 2, 1);
      p.fillRect(33, 8, 1, 2);
      return;
    }
    const [left, right, burst] = craftFrames[index];
    const recipe = recipes[id];
    const [[first, count], [second] = []] = Object.entries(recipe.cost);
    p.drawImage(
      itemArt[first].image,
      (second || count > 1 ? 16 : 18) + left,
      8 - (burst % 2),
    );
    if (second || count > 1)
      p.drawImage(itemArt[second ?? first].image, 21 + right, 7 + (burst % 2));
    if (recipe.camp) {
      p.fillStyle = "#52646a";
      p.fillRect(15, 17, 17, 2);
      p.fillRect(31, 15, 6, 1);
      p.fillStyle = "#de8c58";
      p.fillRect(21, 20, 7, 2);
      p.fillStyle = "#f8ca82";
      p.fillRect(24 - (index % 2), 19, 3, 2);
    } else {
      p.fillStyle = "#9f7955";
      p.fillRect(22 + left, 5 - burst, 7, 2);
      p.fillStyle = "#d5c1a3";
      p.fillRect(28 + left, 3 - burst, 3, 5);
    }
    if (burst) {
      p.fillStyle = burst === 2 ? "#ffe3a5" : "#b8926b";
      p.fillRect(14 - burst, 14 - burst * 2, 2, 1);
      p.fillRect(31 + burst, 12 - burst, 2, 1);
      p.fillRect(24, 14 - burst * 3, 1, 2);
    }
    p.fillStyle = "#daac68";
    p.fillRect(8, 25, Math.round((32 * (index + 1)) / craftFrames.length), 1);
  };
}

const craftDuration = 0.9;
export function createCampCrafting(deps) {
  const {
    $,
    stockLabels,
    recipes,
    getSurvivalCamp,
    getState,
    say,
    setMessage,
    survivalHud,
    writeSave,
    startAction,
    sound,
    sparks,
    stockCanPay,
    stockPay,
    unlockProblem,
    campProjectDone,
    canReachCell,
    paintPack,
  } = deps;

  const drawCraftPreview = createCampCraftPreview(
    $("craftCanvas").getContext("2d"),
    recipes,
  );
  let craftJob = null;
  let craftResult = null;

  function recipeProblem(id) {
    const { survival } = getState();
    const recipe = recipes[id];
    if (recipe.machineOnly) return "Produced automatically at a facility.";
    const learnedInField =
      recipe.learnAt &&
      survival.encounterProgress.spent.some((id) =>
        id.startsWith(`${recipe.learnAt}@`),
      );
    const locked = unlockProblem(
      learnedInField ? undefined : recipe.tech,
      recipe.metaUnlock,
    );
    if (locked) {
      return recipe.learnAt && !learnedInField
        ? `${locked} or investigate ${encounterById.get(recipe.learnAt).name}`
        : locked;
    }
    if (recipe.project && !campProjectDone(recipe.project)) {
      return `Build ${campProjects[recipe.project].name}`;
    }
    if (recipe.camp && survival.fuel <= 0)
      return "Go to camp and press T for firewood";
    if (recipe.unique && survival.stock[id] > 0) return "Equipped";
    if (recipe.camp && !canReachCell(getSurvivalCamp()))
      return "Move closer to the campfire";
    if (stockCanPay(recipe.cost)) return "";
    return (
      materialShortfall(recipe.cost, survival.stock, stockLabels) ||
      "Insufficient material"
    );
  }

  const survivalCampPoint = () => {
    const c = getSurvivalCamp();
    return point(c.x, c.y);
  };

  function quantity(survival, id, batch) {
    return craftQuantity(
      survival.stock,
      survival.packSlots,
      recipes[id],
      id,
      batch,
      packRules.slots,
      packRules.stackSize,
    );
  }

  function beginCraft(id, batch = false) {
    const { mode, phase, player, survival } = getState();
    const recipe = recipes[id];
    if (
      mode !== "survival" ||
      !recipe ||
      craftJob ||
      (phase !== "play" && phase !== "pack")
    ) {
      return false;
    }
    if (phase === "pack") deps.showCraftSlots(id);
    const problem = recipeProblem(id);
    const count = problem ? 0 : quantity(survival, id, batch);
    if (!count) {
      const message = problem || "Pack is full.";
      if (phase === "pack") $("packStatus").textContent = message;
      else say(message, "denied");
      return false;
    }
    craftJob = { id, batch, count, elapsed: 0, frame: -1 };
    craftResult = null;
    const product = batch
      ? `${count * recipe.count} ${stockLabels[id]}`
      : stockLabels[id];
    const message = `Crafting ${product}…`;
    if (phase === "pack") {
      $("packStatus").textContent = message;
      paintPack();
      $("closePack").focus();
      drawCraftPreview(id, 0);
    } else {
      const at = survivalCampPoint();
      const dx = at.x - player.x;
      const dy = at.y - player.y;
      const d = Math.hypot(dx, dy);
      startAction(
        "craft",
        craftDuration,
        d ? dx / d : player.dx,
        d ? dy / d : player.dy,
        recipe.camp ? "pan" : "hammer",
      );
      setMessage(message);
    }
    sound("cue");
    return true;
  }

  function cancelCraft() {
    const { player } = getState();
    craftJob = null;
    if (player?.action?.kind === "craft") player.action = null;
  }

  function advanceCraft(dt) {
    const { phase, survival, player } = getState();
    const job = craftJob;
    const recipe = recipes[job.id];
    job.elapsed += dt;
    const frame = Math.min(
      craftFrameCount - 1,
      Math.floor((job.elapsed / craftDuration) * craftFrameCount),
    );
    if (job.frame !== frame) {
      job.frame = frame;
      if (phase === "pack") drawCraftPreview(job.id, frame);
      else if (frame === 2 || frame === 4) {
        const at = survivalCampPoint();
        sparks(at.x, at.y - 4, "#ffbc73", 6, "ember");
      }
    }
    if (job.elapsed < craftDuration) return;
    cancelCraft();
    const blocked = recipeProblem(job.id);
    const count = blocked
      ? 0
      : Math.min(job.count, quantity(survival, job.id, job.batch));
    const problem = blocked || (count ? "" : "Pack is full.");
    let message =
      problem || `Crafted ${count * recipe.count} ${stockLabels[job.id]}.`;
    if (!problem) {
      stockPay(
        Object.fromEntries(
          Object.entries(recipe.cost).map(([id, cost]) => [id, cost * count]),
        ),
      );
      survival.stock[job.id] += recipe.count * count;
      craftResult = job.id;
      sparks(player.x, player.y - 4, "#ffd898", 12, "magic");
      survivalHud();
      message = withSaveWarning(message, writeSave());
    }
    say(message, problem ? "denied" : "seal");
    if (phase === "pack") {
      const restoreRecipeFocus = document.activeElement === $("closePack");
      $("packStatus").textContent = message;
      paintPack();
      drawCraftPreview(craftResult, craftFrameCount);
      if (restoreRecipeFocus) {
        $("recipeList")
          .querySelector(`[data-craft="${job.id}"]:enabled`)
          ?.focus();
      }
    }
  }

  return {
    recipeProblem,
    drawCraftPreview,
    beginCraft,
    cancelCraft,
    advanceCraft,
    getCraftJob: () => craftJob,
    resetCraftJob: () => {
      craftJob = null;
    },
    clearCraftResult: () => {
      craftResult = null;
    },
  };
}
