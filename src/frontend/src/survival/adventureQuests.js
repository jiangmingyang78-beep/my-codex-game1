import { enemySpecs } from "./config.js";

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

  return {
    commissions,
    commissionProgress,
    renderAdventureQuests,
    interactCommissions,
    discoverLandmark,
  };
}
