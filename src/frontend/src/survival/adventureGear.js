import gearData from "../data/adventureGear.json";
import { createAdventureGearRender } from "./adventureGearRender.js";
import {
  createAdventureGearCatalog,
  createAdventureQuests,
} from "./adventureQuests.js";
import { MAX_HP, clamp, point } from "./config.js";
import { survivalInkMaxHp } from "./survivalInkHealth.js";

const { qualities, gearSlots, chestStyles } = gearData;

export function itemValue(id, val) {
  return id === "guard" || id === "speed" || id === "haste"
    ? `${Math.round(val * 100)}%`
    : Number(val.toFixed(2));
}

export function blessingText(mods) {
  return Object.entries(mods)
    .map(
      ([id, val]) =>
        `${gearData.statNames[id]} ${val > 0 ? "+" : ""}${itemValue(id, val)}`,
    )
    .join(" · ");
}

export function createAdventureGear(deps) {
  const { defineContent, getState, say, sparks, renderHud } = deps;
  const catalog = createAdventureGearCatalog(deps);
  const {
    blessings,
    blades,
    gearBases,
    treasures,
    adventureSites,
    wornWeapon,
    actionTiles,
    forgedSword,
    emberSword,
  } = catalog;

  const makeAdventureGear = () => ({
    used: new Set(),
    opened: new Set(),
    inventory: [wornWeapon],
    equipped: { weapon: wornWeapon.id, armor: null, boots: null, charm: null },
    arrows: [],
    stats: null,
    quests: {
      accepted: false,
      visited: new Set(),
      claimed: new Set(),
      recovered: false,
    },
  });

  function loadout() {
    const { mode, player } = getState();
    return mode === "adventure" ? player.adventure : null;
  }

  const equippedItem = (gear, slot) =>
    gear.inventory.find((item) => item.id === gear.equipped[slot]);

  function recalcGear() {
    const gear = loadout();
    if (!gear) return;
    const totals = { health: 0, guard: 0, speed: 0, haste: 0, power: 0 };
    const equipped = Object.fromEntries(
      Object.keys(gearSlots).map((slot) => [slot, equippedItem(gear, slot)]),
    );
    const apply = (mods) => {
      for (const [id, value] of Object.entries(mods)) totals[id] += value;
    };
    for (const shrine of blessings) {
      if (gear.used.has(shrine.contentId)) apply(shrine.mods);
    }
    for (const item of Object.values(equipped)) {
      if (item) apply(item.mods);
    }
    const weapon = blades[equipped.weapon?.base || "worn"];
    gear.stats = {
      ...totals,
      health: MAX_HP + totals.health,
      guard: clamp(totals.guard, 0, 0.55),
      damage: weapon.power + totals.power,
      move: 91 * (1 + totals.speed),
      delay: weapon.delay * (1 - totals.haste),
      weapon,
    };
  }

  const maxHealth = () =>
    loadout()?.stats?.health ?? survivalInkMaxHp(getState().survival);

  function combatWeapon() {
    const { mode, survival } = getState();
    if (survival?.stock.emberBlade > 0) return emberSword;
    if (mode === "survival" && survival?.stock.ironEdge > 0) return forgedSword;
    return loadout()?.stats?.weapon ?? blades.worn;
  }

  function makeGearItem(base, tier, id) {
    const spec = gearBases[base];
    return defineContent("equipment", base, {
      id,
      base,
      tier,
      slot: spec.slot,
      mods: spec.mods(tier),
    });
  }

  function lootFrom(chest, random = Math.random) {
    const sum = chest.tiers.reduce((acc, [, weight]) => acc + weight, 0);
    let roll = random() * sum;
    let tier = chest.tiers.at(-1)[0];
    for (const [candidate, weight] of chest.tiers) {
      roll -= weight;
      if (roll < 0) {
        tier = candidate;
        break;
      }
    }
    const base = chest.pool[Math.floor(random() * chest.pool.length)];
    return makeGearItem(base, tier, `loot-${chest.contentId}`);
  }

  let renderApi;
  function interactLoot(item) {
    const { player } = getState();
    const gear = loadout();
    const at = point(item.x, item.y);
    if (item.type === "blessing") {
      if (gear.used.has(item.contentId)) {
        say(`${item.name}The blessing has come into effect.`);
        return;
      }
      const before = maxHealth();
      gear.used.add(item.contentId);
      recalcGear();
      player.hp = Math.min(maxHealth(), player.hp + maxHealth() - before);
      sparks(at.x, at.y - 8, item.color, 22);
      say(`${item.name}:  ${item.label}.`, "seal");
    } else if (gear.opened.has(item.contentId)) {
      say(`This${item.name}Already open.`);
      return;
    } else {
      const loot = lootFrom(item);
      gear.inventory.push(loot);
      gear.opened.add(item.contentId);
      sparks(at.x, at.y - 6, qualities[loot.tier].color, 14 + loot.tier * 6);
      say(
        `Get in ${qualities[loot.tier].name}·${loot.name}.Press I to view and change.`,
        loot.tier >= 2 ? "seal" : "heal",
      );
    }
    renderHud();
  }

  function equipItem(id) {
    const { player } = getState();
    const gear = loadout();
    const item = gear?.inventory.find((entry) => entry.id === id);
    if (!item) return;
    const equipped = gear.equipped[item.slot] === id;
    if (equipped && id === wornWeapon.id) return;
    gear.equipped[item.slot] = equipped
      ? item.slot === "weapon"
        ? wornWeapon.id
        : null
      : item.id;
    say(`${equipped ? "Unequipped" : "Equipped"} ${item.name}.`);
    recalcGear();
    player.hp = Math.min(maxHealth(), player.hp);
    renderHud();
    renderApi.paintGear();
  }

  const questsApi = createAdventureQuests({ ...deps, loadout, makeGearItem });
  renderApi = createAdventureGearRender({
    ...deps,
    blessings,
    treasures,
    adventureSites,
    blades,
    wornWeapon,
    itemValue,
    blessingText,
    loadout,
    equippedItem,
  });

  return {
    blessings,
    qualities,
    gearSlots,
    blades,
    gearBases,
    chestStyles,
    treasures,
    wornWeapon,
    actionTiles,
    ...questsApi,
    itemValue,
    blessingText,
    makeAdventureGear,
    loadout,
    recalcGear,
    maxHealth,
    combatWeapon,
    makeGearItem,
    lootFrom,
    interactLoot,
    equipItem,
    ...renderApi,
  };
}
