import {
  ink,
  ivory,
  pedestalArt,
  shrineRune,
  shrineRunes,
} from "./characterSprites.js";
import { pixelArt } from "./colorAndPixelArt.js";
import { MAX_HP, clamp, enemySpecs, point } from "./config.js";
import { itemIcon } from "./itemSprites.js";

export const qualities = [
  { name: "Normal", color: "#d2c5af" },
  { name: "Very good", color: "#9cdea2" },
  { name: "Very rare", color: "#87cfff" },
  { name: "Legendary", color: "#ffd27f" },
];

export const gearSlots = {
  weapon: "Weapon",
  armor: "Armor",
  boots: "Boots",
  charm: "Charms",
};

export const chestStyles = [
  {
    name: "The wooden box",
    wood: "#a6754d",
    lid: "#c59261",
    edge: "#624943",
    latch: "#e9bd77",
    light: "#d8a771",
    band: "#886e57",
  },
  {
    name: "Iron box",
    wood: "#496173",
    lid: "#7b91a0",
    edge: "#364354",
    latch: "#d3e1dc",
    light: "#a6babc",
    band: "#87959a",
  },
  {
    name: "The Crystal Box",
    wood: "#57517c",
    lid: "#796dac",
    edge: "#413858",
    latch: "#c9a8ff",
    light: "#a599d0",
    band: "#7f71a2",
  },
  {
    name: "Gugkin Box",
    wood: "#97713d",
    lid: "#d3a95f",
    edge: "#634d37",
    latch: "#ffe6a4",
    light: "#ecc779",
    band: "#bb9360",
  },
];

const chestClosedPattern = `
  ...oooooooooo...
  ..ohhhhhhhhlso..
  .obllhlllllsbso.
  oblwlwwlwwwsbwso
  oblwwwwwwwwsbwso
  oxbooooxxoooboxo
  obwlwlxlgowwbbso
  obwwwlxlgowwbbso
  oxswwssoowwsxsso
  obssswwsswwsbso.
  .ooooooooooooo..`;

const chestOpenPattern = `
  ...oooooooooo...
  ..ohhhhhhhhlso..
  ..obooooooobso..
  ..obosssoosbso..
  ..obosooooobso..
  ..oxoossoosxso..
  .oblooooooolbso.
  oblsssssssssbwso
  oxboooooooooobxo
  obwlwlwxxowwbbso
  obwwwwxlgowwbbso
  oxswwssoowwsxsso
  obssswwsswwsbso.
  .ooooooooooooo..`;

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

const statNames = {
  power: "Attack",
  health: "Health",
  guard: "Cut",
  speed: "Move it",
  haste: "Attack speed",
};

const siteRects = {
  board: [
    ["#382d30", -6, -13, 12, 10],
    ["#926646", -5, -12, 10, 7],
    ["#e0bb88", -3, -11, 6, 4],
    ["#80533e", -2, -9, 4, 1],
    ["#a17c55", -1, -4, 2, 7],
  ],
  root: [
    ["#684c39", -3, -13, 6, 13],
    ["#ad8056", -2, -12, 2, 8],
    ["#72563b", -7, -2, 14, 4],
    ["#7f9461", -7, -4, 5, 3],
  ],
  watch: [
    ["#693f3b", -6, -7, 12, 8],
    ["#ac795d", -4, -13, 8, 7],
    ["#e2ae81", -7, -8, 14, 2],
    ["#493334", -2, -10, 4, 3],
  ],
  mirror: [
    ["#446b80", -6, -6, 12, 8],
    ["#77b6cb", -4, -11, 8, 9],
    ["#c9eaf1", -3, -10, 4, 3],
    ["#56879d", 0, -5, 4, 3],
  ],
};

export function itemValue(id, val) {
  return id === "guard" || id === "speed" || id === "haste"
    ? `${Math.round(val * 100)}%`
    : Number(val.toFixed(2));
}

export function blessingText(mods) {
  return Object.entries(mods)
    .map(
      ([id, val]) =>
        `${statNames[id]} ${val > 0 ? "+" : ""}${itemValue(id, val)}`,
    )
    .join(" · ");
}

export function createAdventureGear(deps) {
  const {
    $,
    mini,
    defineContent,
    defineContentGroup,
    commissionBoard,
    landmarks,
    getState,
    setPhase,
    say,
    sparks,
    renderHud,
    drawMini,
    inView,
    castShadow,
    shadow,
    sprite,
    rect,
    clearAdventureInput,
  } = deps;

  const defineBlessing = (id, x, y, label, color, mods) =>
    defineContent("blessing", id, { id, x, y, label, color, mods });
  const blessings = [
    defineBlessing(
      "vigor",
      8,
      14,
      "Life cap +-Aren and reply 2 points of life",
      "#88dfaa",
      { health: 2 },
    ),
    defineBlessing("might", 11, 5, "Attack injury +0.4", "#f8a384", {
      power: 0.4,
    }),
    defineBlessing("ward", 29, 9, "The harm is down by 18%", "#f2c98b", {
      guard: 0.18,
    }),
    defineBlessing(
      "wind",
      11,
      26,
      "Move speed + 15%, attack interval reduced by 12%",
      "#96cfff",
      { speed: 0.15, haste: 0.12 },
    ),
  ];

  const blessingRunes = Object.fromEntries(
    blessings.map(({ id, color }) => [
      id,
      {
        bright: shrineRune(shrineRunes[id], color),
        spent: shrineRune(shrineRunes[id], "#a8a196"),
      },
    ]),
  );

  const blades = defineContentGroup("equipment", {
    worn: { power: 1, range: 30, arc: 0.12, delay: 0.31, color: "#ffe1a7" },
    sword: { power: 1.32, range: 33, arc: 0.04, delay: 0.34, color: "#ffdca1" },
    dagger: {
      power: 0.95,
      range: 24,
      arc: 0.26,
      delay: 0.22,
      color: "#aeeed0",
    },
    spear: { power: 1.46, range: 43, arc: 0.53, delay: 0.41, color: "#bee0fc" },
    axe: { power: 1.74, range: 33, arc: -0.25, delay: 0.55, color: "#ffb392" },
    bow: {
      power: 1.42,
      range: 108,
      delay: 0.52,
      color: "#e9cb97",
      ranged: true,
    },
  });

  const gearBases = {
    ...Object.fromEntries(
      Object.keys(blades)
        .filter((key) => key !== "worn")
        .map((key) => [
          key,
          { slot: "weapon", mods: (q) => ({ power: 0.21 * q }) },
        ]),
    ),
    leather: {
      slot: "armor",
      mods: (q) => ({ health: 1, guard: 0.075 + q * 0.038, speed: 0.025 }),
    },
    mail: {
      slot: "armor",
      mods: (q) => ({ health: 2, guard: 0.14 + q * 0.047, speed: -0.07 }),
    },
    runner: { slot: "boots", mods: (q) => ({ speed: 0.08 + q * 0.037 }) },
    swift: {
      slot: "boots",
      mods: (q) => ({ speed: 0.05 + q * 0.03, haste: 0.045 + q * 0.03 }),
    },
    ember: {
      slot: "charm",
      mods: (q) => ({ power: 0.16 + q * 0.085, haste: 0.06 }),
    },
    heart: {
      slot: "charm",
      mods: (q) => ({ health: q >= 2 ? 2 : 1, guard: 0.04 + q * 0.025 }),
    },
  };

  const defineChest = (id, x, y, style, pool, tiers) =>
    defineContent("chest", id, { x, y, style, pool, tiers });
  const treasures = [
    defineChest("camp", 4, 15, 0, ["sword", "dagger"], [[0, 1]]),
    defineChest(
      "moss",
      13,
      8,
      0,
      ["leather", "runner"],
      [
        [0, 1],
        [1, 1],
      ],
    ),
    defineChest("westRuins", 20, 6, 1, ["spear", "axe"], [[1, 1]]),
    defineChest("eastRuins", 30, 7, 1, ["mail", "leather"], [[2, 1]]),
    defineChest(
      "frost",
      9,
      24,
      1,
      ["runner", "swift"],
      [
        [1, 1],
        [2, 1],
      ],
    ),
    defineChest(
      "southBank",
      21,
      26,
      2,
      ["bow"],
      [
        [2, 4],
        [3, 1],
      ],
    ),
    defineChest(
      "oldPath",
      32,
      19,
      2,
      ["ember", "heart"],
      [
        [2, 3],
        [3, 1],
      ],
    ),
    defineChest(
      "sealedRuins",
      39,
      13,
      3,
      ["sword", "dagger", "spear", "axe", "bow"],
      [[3, 1]],
    ),
  ];
  const adventureSites = [commissionBoard, ...landmarks];

  const wornWeapon = defineContent("equipment", "worn", {
    id: blades.worn.contentId,
    base: "worn",
    slot: "weapon",
    tier: 0,
    mods: {},
  });

  const actionTiles = [
    ...blessings.map((a) => ({ ...a, type: "blessing" })),
    ...treasures.map((a) => ({
      ...a,
      name: chestStyles[a.style].name,
      type: "treasure",
    })),
  ];

  function makeAdventureGear() {
    return {
      used: new Set(),
      opened: new Set(),
      inventory: [wornWeapon],
      equipped: {
        weapon: wornWeapon.id,
        armor: null,
        boots: null,
        charm: null,
      },
      arrows: [],
      stats: null,
      quests: {
        accepted: false,
        visited: new Set(),
        claimed: new Set(),
        recovered: false,
      },
    };
  }

  function loadout() {
    const { mode, player } = getState();
    return mode === "adventure" ? player.adventure : null;
  }

  function equippedItem(gear, slot) {
    return gear.inventory.find((item) => item.id === gear.equipped[slot]);
  }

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

  function maxHealth() {
    return loadout()?.stats?.health ?? MAX_HP;
  }

  const forgedSword = defineContent("stock", "ironEdge", {
    ...blades.worn,
    power: 1.7,
    range: 34,
    delay: 0.3,
  });
  const emberSword = defineContent("stock", "emberBlade", {
    ...blades.worn,
    power: 2.6,
    range: 38,
    delay: 0.28,
    color: "#ff8a4c",
  });

  function combatWeapon() {
    const { mode, survival } = getState();
    if (survival?.stock.emberBlade > 0) return emberSword;
    if (mode === "survival" && survival?.stock.ironEdge > 0) return forgedSword;
    return loadout()?.stats?.weapon ?? blades.worn;
  }

  const commissions = [
    defineContent("quest", "survey", {
      id: "survey",
      goal: landmarks.length,
      base: "swift",
      tier: 1,
    }),
    defineContent("quest", "shields", {
      id: "shields",
      goal: enemySpecs.filter(([id]) => id === "shield").length,
      base: "mail",
      tier: 2,
    }),
  ];

  function commissionProgress(commission, quests) {
    if (commission.id === "survey") return quests.visited.size;
    let defeated = 0;
    for (const enemy of getState().enemies) {
      if (enemy.id === "shield" && enemy.hp <= 0) defeated++;
    }
    return defeated;
  }

  function renderAdventureQuests() {
    const { enemies, lit } = getState();
    const quests = loadout()?.quests;
    if (!quests) return;
    $("mainQuest").textContent = quests.recovered
      ? "The fire has been recovered."
      : lit.size < 3
        ? `Light the altar ${lit.size} / 3`
        : enemies.some((e) => e.id === "keeper" && e.hp > 0)
          ? "The seal was sealed east, and the ashes were defeated."
          : "Close to the fire, press E to get back.";
    $("contracts").innerHTML = commissions
      .map((commission) => {
        const progress = commissionProgress(commission, quests);
        const status = quests.claimed.has(commission.contentId)
          ? "Incentives have been received"
          : !quests.accepted
            ? "Get the camp entrusted card"
            : progress >= commission.goal
              ? "Returns the commission"
              : `${progress} / ${commission.goal}`;
        return `<li>${commission.name} · ${status}</li>`;
      })
      .join("");
  }

  function interactCommissions() {
    const gear = loadout();
    const quests = gear.quests;
    if (!quests.accepted) {
      quests.accepted = true;
      say(
        "The site was commissioned.marks are marked on the map for survey.",
        "cue",
      );
    } else {
      const rewards = [];
      for (const commission of commissions) {
        if (
          quests.claimed.has(commission.contentId) ||
          commissionProgress(commission, quests) < commission.goal
        ) {
          continue;
        }
        const reward = makeGearItem(
          commission.base,
          commission.tier,
          `commission-${commission.contentId}`,
        );
        gear.inventory.push(reward);
        quests.claimed.add(commission.contentId);
        rewards.push(reward.name);
      }
      const rewarded = rewards.length > 0;
      say(
        rewarded
          ? `Commission rewards: ${rewards.join(", ")}. Press I to equip.`
          : quests.claimed.size === commissions.length
            ? "The camp commission has been fully completed."
            : "After the commission is completed, you return for the reward.",
        rewarded ? "seal" : "cue",
      );
    }
    renderAdventureQuests();
  }

  function discoverLandmark(item) {
    const quests = loadout().quests;
    const fresh = !quests.visited.has(item.contentId);
    quests.visited.add(item.contentId);
    say(
      `${fresh ? "Surveyed " : "Recorded "}${item.name}. ${item.notes}`,
      fresh ? "heal" : "cue",
    );
    renderAdventureQuests();
    drawMini();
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
    paintGear();
  }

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
      actors.push({
        y: point(item.x, item.y).y,
        draw: () => drawItem(item),
      });
    }
  }

  function addGearActors(actors) {
    appendGearActors(actors, adventureSites, drawAdventureSite);
    appendGearActors(actors, blessings, drawBlessing);
    appendGearActors(actors, treasures, drawTreasure);
  }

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
    commissions,
    itemValue,
    blessingText,
    makeAdventureGear,
    loadout,
    recalcGear,
    maxHealth,
    combatWeapon,
    commissionProgress,
    renderAdventureQuests,
    interactCommissions,
    discoverLandmark,
    makeGearItem,
    lootFrom,
    interactLoot,
    equipItem,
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
