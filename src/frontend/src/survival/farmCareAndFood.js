import { useHotProvision as applyHotProvision } from "../systems/survival.ts";
import { campProjectEffects } from "../systems/survival/campProjects.ts";
import { insideSurvivalCamp as insideCamp } from "../systems/survival/survivalBiomes.ts";
import { animalFeedTime } from "./characterSprites.js";
import { MAX_HP } from "./config.js";

const warmFood = [
  "pineTea",
  "hotBerrySoup",
  "roastSweetPotato",
  "roastIcefish",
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
      dropGroundItems(animal, hen ? { egg: 2 + bonus } : { wool: 1 });
      animal.ready = false;
      links.say(
        hen
          ? "Eggs have fallen, near pick."
          : "The wool has fallen, near to pick it up.",
        "seal",
      );
      return true;
    }
    if (animal.feed > 0) {
      links.say(
        `${name}We've been fed and we need to make an appointment ${Math.ceil(animal.feed)} s.`,
      );
      return false;
    }
    if (s.wheat <= 0) {
      links.say(`You need Wheat to feed ${name}.`, "denied");
      return false;
    }
    s.wheat--;
    animal.feed = animalFeedTime[hen ? "hen" : "sheep"];
    sparks(animal.x, animal.y - 5, "#eab399", 8);
    links.say(`Fed ${name}.`, "heal");
    return true;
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
    if (!provision || s[id] <= 0) return;
    const healed = provision.health && player.hp < MAX_HP;
    const fed = provision.hunger && survival.hunger < 100;
    if (!healed && !fed && !provision.warmth) return;
    if (provision.warmth) {
      const until = survival.age + provision.warmth;
      survival.warmUntil = survival.cozyMode
        ? Math.max(survival.warmUntil, until)
        : until;
      applyHotProvision(survival, survival.cozyMode);
    }
    s[id]--;
    if (healed) {
      player.hp = Math.min(MAX_HP, player.hp + provision.health);
      renderHud();
    }
    if (fed)
      survival.hunger = Math.min(100, survival.hunger + provision.hunger);
    const message = `${provision.health ? "Used " : "Ate "}${stockLabels[id]}${provision.warmth ? `, Cold resistance ${provision.warmth} s.` : "."}`;
    links.say(message, "heal");
    sparks(player.x, player.y - 2, healed ? "#a6dfba" : "#f0cd93", 8, "magic");
    survivalHud();
    writeSave();
    if (phase === "pack") {
      $("packStatus").textContent = message;
      paintPack();
      const next =
        $("packStock").querySelector(
          `[data-use="${id}"][aria-disabled="false"]`,
        ) ?? $("closePack");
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
