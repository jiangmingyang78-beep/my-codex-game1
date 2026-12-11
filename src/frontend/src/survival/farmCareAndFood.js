import { useHotProvision as applyHotProvision } from "../systems/survival.ts";
import { campProjectEffects } from "../systems/survival/campProjects.ts";
import { insideSurvivalCamp as insideCamp } from "../systems/survival/survivalBiomes.ts";
import { animalFeedTime } from "./characterSprites.js";
import { survivalInkMaxHp } from "./survivalInkHealth.js";

import { provisionAction, provisionProblem } from "./provisionEffects.js";
import { withSaveWarning } from "./saveWarning.js";
import { applyFoodCondition } from "./survivalPressure.js";

const warmFood = [
  "pineTea",
  "hotBerrySoup",
  "roastSweetPotato",
  "roastIcefish",
  "grainPorridge",
  "icefishChowder",
  "surveyGriddlecake",
  "winterleafInfusion",
];
const shiveringFood = [...warmFood, "driedHerb"];
const hungerFood = [
  "egg",
  "bread",
  "boiled",
  "berry",
  "frostBerry",
  "sandFruit",
  "honey",
  "trailmix",
  ...warmFood,
];
export function createFarmCareAndFood(deps, links) {
  const {
    $,
    contentById,
    henId,
    stockLabels,
    provisions,
    getState,
    renderHud,
    survivalHud,
    paintPack,
    writeSave,
    sparks,
    campProjectDone,
    dropGroundItems,
    getCraftJob,
  } = deps;
  function careFor(animal) {
    const { survival } = getState();
    const s = survival.stock;
    const name = contentById.get(animal.kind).name;
    const hen = animal.kind === henId;
    if (animal.ready) {
      const home = links.worldCell(animal.home);
      const bonus =
        hen && insideCamp(home.x, home.y) && campProjectDone("feedingTrough")
          ? campProjectEffects.bonusEggs
          : 0;
      const eggs = 2 + bonus;
      dropGroundItems(animal, hen ? { egg: eggs } : { wool: 1 });
      animal.ready = false;
      const pickup = hen
        ? `dropped ${eggs} Eggs. Walk near them to pick them up.`
        : "dropped 1 Wool. Walk near it to pick it up.";
      links.say(`${name} ${pickup}`, "seal");
      return true;
    }
    const product = hen ? "Eggs" : "Wool";
    const readyIn = () => `${product} in ${Math.ceil(animal.feed)} s.`;
    if (animal.feed > 0) {
      links.say(`${name} is already fed. ${readyIn()}`);
      return false;
    }
    if (s.wheat <= 0) {
      links.say(`You need Wheat to feed ${name}.`, "denied");
      return false;
    }
    s.wheat--;
    animal.feed = animalFeedTime[hen ? "hen" : "sheep"];
    sparks(animal.x, animal.y - 5, "#eab399", 8);
    links.say(`Fed ${name} 1 Wheat. ${readyIn()}`, "heal");
    return true;
  }

  function reportProvision(message, phase, tone) {
    links.say(message, tone);
    if (phase === "pack") $("packStatus").textContent = message;
  }

  function consumeProvision(id) {
    const { mode, phase, survival, player } = getState();
    if (
      mode !== "survival" ||
      getCraftJob() ||
      (phase !== "play" && phase !== "pack")
    ) {
      return;
    }
    const s = survival.stock;
    const provision = provisions[id];
    if (!provision) return;
    if ((s[id] ?? 0) <= 0) {
      reportProvision(`No ${stockLabels[id]} left.`, phase, "denied");
      return;
    }
    const problem = provisionProblem(provision, survival, player, id);
    if (problem) {
      reportProvision(problem, phase, "denied");
      return;
    }
    const before = {
      hp: player.hp,
      hunger: survival.hunger,
      temperature: survival.temperature,
      shivering: survival.shivering,
      warmUntil: survival.warmUntil ?? 0,
    };
    const healed = provision.health && player.hp < survivalInkMaxHp(survival);
    const fed = provision.hunger && survival.hunger < 100;
    if (provision.warmth) {
      const until = survival.age + provision.warmth;
      survival.warmUntil = Math.max(before.warmUntil, until);
      applyHotProvision(survival, survival.cozyMode);
    }
    const sanity = applyFoodCondition(survival, id, player, provision.warmth);
    s[id]--;
    if (healed) {
      player.hp = Math.min(
        survivalInkMaxHp(survival),
        player.hp + provision.health,
      );
      renderHud();
    }
    if (fed)
      survival.hunger = Math.min(100, survival.hunger + provision.hunger);
    const health = player.hp - before.hp;
    const visibleHealth = Number(health.toFixed(2));
    const fullness = Math.ceil(survival.hunger) - Math.ceil(before.hunger);
    const warmth =
      Math.ceil(survival.temperature) - Math.ceil(before.temperature);
    const effects = [
      health > 0 &&
        (visibleHealth ? `Health +${visibleHealth}` : "Health gain <0.01"),
      fullness > 0 && `Fullness +${fullness}`,
      sanity > 0 && `Sanity +${Math.round(sanity)}`,
      warmth > 0 && `Warmth +${warmth}`,
      before.shivering && !survival.shivering && "Shivering cleared",
      provision.warmth &&
        (survival.warmUntil > before.warmUntil
          ? `Cold resistance ${Math.ceil(provision.warmth)} s`
          : `Cold resistance unchanged (${Math.ceil(survival.warmUntil - survival.age)} s left)`),
    ]
      .filter(Boolean)
      .join(" · ");
    const message = `${provisionAction(id, provision.health).receipt} ${stockLabels[id]}.${effects ? ` ${effects}.` : ""}`;
    reportProvision(message, phase, "heal");
    sparks(player.x, player.y - 2, healed ? "#a6dfba" : "#f0cd93", 8, "magic");
    survivalHud();
    if (writeSave() === false) {
      const warning = withSaveWarning(message, false);
      deps.setMessage(warning);
      if (phase === "pack") $("packStatus").textContent = warning;
    }
    if (phase === "pack") {
      paintPack();
      const next =
        $("packStock").querySelector(
          `[data-use="${id}"][aria-disabled="false"]`,
        ) ??
        $("packStock").querySelector('[data-use][aria-disabled="false"]') ??
        $("closePack");
      next.focus();
    }
  }

  function eat() {
    const { mode, phase, survival } = getState();
    if (mode !== "survival" || phase !== "play" || getCraftJob()) return;
    if (survival.cozyMode && survival.shivering) {
      const hot = shiveringFood.find((id) => survival.stock[id] > 0);
      if (hot) {
        consumeProvision(hot);
        return;
      }
      if (survival.hunger >= 100) {
        links.say("Rest by a lit campfire or find something hot.");
        return;
      }
    }
    if (survival.hunger >= 100) {
      links.say("You're not hungry now.");
      return;
    }
    const food = hungerFood.find((id) => survival.stock[id] > 0);
    if (food) consumeProvision(food);
    else {
      links.say(
        "No food. You can collect eggs or bake bread with wheat on a bonfire.",
        "denied",
      );
    }
  }

  function progressAnimal(a, dt) {
    if (a.feed <= 0) return;
    a.feed = Math.max(0, a.feed - dt);
    if (a.feed === 0) a.ready = true;
  }

  return { careFor, consumeProvision, eat, progressAnimal };
}
