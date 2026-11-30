import gearData from "../data/adventureGear.json";
import {
  ink,
  ivory,
  pedestalArt,
  shrineRune,
  shrineRunes,
} from "./characterSprites.js";
import { pixelArt } from "./colorAndPixelArt.js";
import { point } from "./config.js";
import { itemIcon } from "./itemSprites.js";

const {
  chestStyles,
  chestClosedPattern,
  chestOpenPattern,
  qualities,
  gearSlots,
  siteRects,
} = gearData;

const chestArt = chestStyles.map(({ wood, lid, edge, latch, light, band }) => {
  const colors = {
    o: ink,
    w: wood,
    l: lid,
    s: edge,
    x: latch,
    h: light,
    b: band,
    g: "#704d44",
  };
  return {
    closed: pixelArt(chestClosedPattern, colors, 8, 5),
    open: pixelArt(chestOpenPattern, colors, 8, 8),
  };
});

export function createAdventureGearRender({
  $,
  mini,
  blessings,
  treasures,
  adventureSites,
  blades,
  wornWeapon,
  itemValue,
  blessingText,
  loadout,
  equippedItem,
  getState,
  setPhase,
  inView,
  castShadow,
  shadow,
  sprite,
  rect,
  clearAdventureInput,
}) {
  const blessingRunes = Object.fromEntries(
    blessings.map(({ id, color }) => [
      id,
      {
        bright: shrineRune(shrineRunes[id], color),
        spent: shrineRune(shrineRunes[id], "#a8a196"),
      },
    ]),
  );

  function gearDetails(item) {
    const weapon = blades[item.base];
    if (!weapon) return blessingText(item.mods);
    const reachLabel = weapon.ranged
      ? "Remote arrow"
      : weapon.range >= 40
        ? "Long range close"
        : weapon.range <= 25
          ? "Short-range close-off"
          : "- It's a little close";
    return `Hurt ${itemValue("power", weapon.power + (item.mods.power || 0))} · ${reachLabel} · ${weapon.delay.toFixed(2)} Seconds`;
  }

  function paintGear() {
    const gear = loadout();
    if (!gear) return;
    const { stats } = gear;
    $("equipmentStats").textContent =
      `Hurt ${itemValue("power", stats.damage)}  ·  Health ${stats.health}  ·  Cut ${itemValue("guard", stats.guard)}  ·  Move it ${Math.round((stats.move / 91) * 100)}% · ${stats.delay.toFixed(2)} Seconds`;
    $("blessingSummary").textContent = gear.used.size
      ? blessings
          .filter((shrine) => gear.used.has(shrine.contentId))
          .map((shrine) => `${shrine.name} (${shrine.label})`)
          .join(" · ")
      : "No altar blessings yet";
    $("gearSlots").innerHTML = Object.entries(gearSlots)
      .map(([slot, label]) => {
        const item = equippedItem(gear, slot);
        return `<div><small>${label}</small><span class="gear-item">${item ? itemIcon(item.base) : ""}<b style='color:${qualities[item?.tier ?? 0].color}'>${item?.name ?? "Empty"}</b></span></div>`;
      })
      .join("");
    $("lootList").innerHTML = gear.inventory
      .map((item) => {
        const active = gear.equipped[item.slot] === item.id;
        const quality = qualities[item.tier];
        const starter = item.id === wornWeapon.id;
        return `<li><div class="gear-item">${itemIcon(item.base)}<div><b style='color:${quality.color}'>${quality.name} · ${item.name}</b><small>${gearSlots[item.slot]} · ${gearDetails(item)}</small></div></div><button type='button' data-equip='${item.id}' ${active && starter ? "disabled" : ""}>${active ? (starter ? "Equipped" : "Unload") : "Equipment"}</button></li>`;
      })
      .join("");
  }

  function updateGearHud() {
    const gear = loadout();
    if (!gear) return;
    $("blessingCount").textContent = `${gear.used.size} / ${blessings.length}`;
    $("lootCount").textContent = `${gear.opened.size} / ${treasures.length}`;
    const weapon = equippedItem(gear, "weapon") || wornWeapon;
    const activeWeapon = $("activeWeapon");
    activeWeapon.textContent = weapon.name;
    activeWeapon.style.color = qualities[weapon.tier].color;
  }

  function openGear() {
    const { mode, phase } = getState();
    if (mode !== "adventure" || phase !== "play") return;
    clearAdventureInput();
    setPhase("gear");
    paintGear();
    $("equipmentDialog").showModal();
  }

  function drawTreasure(item) {
    const { x, y } = point(item.x, item.y);
    if (!inView(x, y)) return;
    const open = loadout().opened.has(item.contentId);
    const art = chestArt[item.style];
    const s = chestStyles[item.style];
    castShadow(x, y + 4, 13, 4, 0.6);
    sprite(open ? art.open : art.closed, x, y);
    if (!open && item.style > 1) {
      rect(s.band, x - 1, y - 4, 3, 3);
      rect(s.latch, x, y - 5, 1, 3);
      if (item.style === 3) rect(s.latch, x - 2, y - 4, 5, 1);
    }
  }

  function drawBlessing(item) {
    const { tick } = getState();
    const { x, y } = point(item.x, item.y);
    const active = loadout().used.has(item.contentId);
    if (!inView(x, y)) return;
    castShadow(x, y + 4, 13, 4, 0.7);
    const rune = blessingRunes[item.id];
    sprite(pedestalArt, x, y);
    sprite(active ? rune.spent : rune.bright, x, y - 4);
    if (!active) {
      const mote = y - 14 - Math.round(Math.sin(tick * 4) * 2);
      rect(item.color, x, mote, 1, 2);
      rect(ivory, x - 1, mote + 1, 3, 1);
    }
  }

  function adventureMini() {
    const gear = loadout();
    for (const site of adventureSites) {
      mini.fillStyle = gear.quests.visited.has(site.contentId)
        ? "#78d4a6"
        : site.color;
      mini.fillRect(site.x * 3 - 1, site.y * 3 - 1, 4, 4);
    }
    for (const a of blessings) {
      mini.fillStyle = gear.used.has(a.contentId) ? "#556563" : a.color;
      mini.fillRect(a.x * 3, a.y * 3, 2, 2);
    }
    for (const a of treasures) {
      if (gear.opened.has(a.contentId)) continue;
      mini.fillStyle = chestStyles[a.style].latch;
      mini.fillRect(a.x * 3, a.y * 3, 3, 2);
    }
  }

  function drawAdventureSite(site) {
    const { x, y } = point(site.x, site.y);
    if (!inView(x, y)) return;
    shadow(x, y, 12);
    const key =
      site.type === "board"
        ? "board"
        : site.id === "root" || site.id === "watch"
          ? site.id
          : "mirror";
    for (const [color, dx, dy, w, h] of siteRects[key]) {
      rect(color, x + dx, y + dy, w, h);
    }
    if (site.type !== "board") rect(site.color, x - 1, y - 16, 3, 2);
  }

  function appendGearActors(actors, items, drawItem) {
    for (const item of items) {
      actors.push({ y: point(item.x, item.y).y, draw: () => drawItem(item) });
    }
  }

  function addGearActors(actors) {
    appendGearActors(actors, adventureSites, drawAdventureSite);
    appendGearActors(actors, blessings, drawBlessing);
    appendGearActors(actors, treasures, drawTreasure);
  }

  return {
    gearDetails,
    paintGear,
    updateGearHud,
    openGear,
    drawTreasure,
    drawBlessing,
    adventureMini,
    drawAdventureSite,
    addGearActors,
  };
}
