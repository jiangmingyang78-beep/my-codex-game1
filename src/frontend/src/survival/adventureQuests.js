import gearData from "../data/adventureGear.json";
import { enemySpecs } from "./config.js";

export function createAdventureGearCatalog({
  defineContent,
  defineContentGroup,
  commissionBoard,
  landmarks,
}) {
  const blessings = gearData.blessings.map(([id, x, y, label, color, mods]) =>
    defineContent("blessing", id, { id, x, y, label, color, mods }),
  );
  const blades = defineContentGroup("equipment", gearData.blades);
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
  const treasures = gearData.treasures.map(([id, x, y, style, pool, tiers]) =>
    defineContent("chest", id, { x, y, style, pool, tiers }),
  );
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
      name: gearData.chestStyles[a.style].name,
      type: "treasure",
    })),
  ];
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
  return {
    blessings,
    blades,
    gearBases,
    treasures,
    adventureSites,
    wornWeapon,
    actionTiles,
    forgedSword,
    emberSword,
  };
}

export function createAdventureQuests({
  $,
  defineContent,
  landmarks,
  getState,
  loadout,
  makeGearItem,
  say,
  drawMini,
}) {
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
        let status;
        if (quests.claimed.has(commission.contentId)) {
          status = "Incentives have been received";
        } else if (!quests.accepted) {
          status = "Get the camp entrusted card";
        } else {
          const progress = commissionProgress(commission, quests);
          status =
            progress >= commission.goal
              ? "Returns the commission"
              : `${progress} / ${commission.goal}`;
        }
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

  return {
    commissions,
    commissionProgress,
    renderAdventureQuests,
    interactCommissions,
    discoverLandmark,
  };
}
