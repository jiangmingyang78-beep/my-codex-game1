import { SIZE, distance, point } from "./config.js";

const hasLivingEnemy = (enemies, id) =>
  enemies.some((e) => e.id === id && e.hp > 0);

import { collectSurvivalCrystal } from "./elementChemistry.js";

export function createCombatInteract(deps) {
  const {
    camp,
    altars,
    gate,
    core,
    commissionBoard,
    landmarks,
    actionTiles,
    keys,
    getState,
    sound,
    setMessage,
    renderHud,
  } = deps;

  const targetCandidates = [
    camp,
    ...altars.map((a) => ({ ...a, type: "altar" })),
    gate,
    core,
    commissionBoard,
    ...landmarks,
    ...actionTiles,
  ];

  const targetCenter = point(0, 0);
  function target() {
    const { player } = getState();
    let best = null;
    let bestDistance = 26;
    for (const candidate of targetCandidates) {
      targetCenter.x = candidate.x * SIZE + 8;
      targetCenter.y = candidate.y * SIZE + 8;
      if (
        Math.abs(player.x - targetCenter.x) > bestDistance ||
        Math.abs(player.y - targetCenter.y) > bestDistance
      )
        continue;
      const d = distance(player, targetCenter);
      if (d < bestDistance) {
        best = candidate;
        bestDistance = d;
      }
    }
    return best;
  }

  function interact() {
    const { mode, phase, player, enemies, lit } = getState();
    if (phase !== "play") return;
    if (mode === "survival") {
      const fishingTarget = deps.nearIceFishingSpot();
      if (fishingTarget) {
        deps.fishAt(fishingTarget);
        return;
      }
      const visitor = deps.nearNightVisitor();
      if (visitor) {
        deps.feedNightGuest(visitor);
        return;
      }
      if (collectSurvivalCrystal(getState(), deps)) return;
      const cell = deps.interactCell();
      const tool = deps.heldTool();
      if (deps.examineSite(cell, true)) return;
      if (cell && keys.has("shift") && deps.cultivatedAt(cell.x, cell.y)) {
        deps.actSurvival(cell, "chopPlant");
      } else if (tool === "hand") {
        deps.tapTerrain(cell, tool);
      } else {
        deps.actSurvival(
          cell,
          tool === "plant" || tool === "fertilize" ? "hand" : tool,
        );
      }
      return;
    }
    const item = target();
    if (!item) {
      deps.say(
        "Press E to interact with the landmark or object close to the map.",
        "denied",
      );
      return;
    }
    if (item.type === "board") {
      deps.interactCommissions();
      return;
    }
    if (item.type === "landmark") {
      deps.discoverLandmark(item);
      return;
    }
    if (item.type === "blessing" || item.type === "treasure") {
      deps.interactLoot(item);
      return;
    }
    if (item.type === "camp") {
      player.hp = deps.maxHealth();
      renderHud();
      sound("heal");
      setMessage("You've recovered your life by the bonfire.");
      return;
    }
    if (item.type === "gate") {
      sound(lit.size === 3 ? "cue" : "denied");
      setMessage(
        lit.size === 3
          ? "The seal is open. The ashes are behind the door."
          : "The seal is still in place. Light three altars first.",
      );
      return;
    }
    if (item.type === "core") {
      if (hasLivingEnemy(enemies, "keeper")) {
        setMessage("Ashes guard is still guarding fire.");
      } else if (lit.size === 3) deps.finish(true);
      return;
    }
    if (lit.has(item.sealId)) {
      sound("cue");
      setMessage(`${item.name}It's lit.`);
      return;
    }
    if (hasLivingEnemy(enemies, item.guard)) {
      sound("denied");
      setMessage(`First beat${item.region}Guards.`);
      return;
    }
    lit.add(item.sealId);
    player.hp = Math.min(deps.maxHealth(), player.hp + 2);
    renderHud();
    sound("seal");
    const p = point(item.x, item.y);
    deps.sparks(p.x, p.y - 8, item.color, 18);
    if (lit.size === 3) sound("gate");
    setMessage(
      lit.size === 3
        ? "Three altars have been lit. The east door is open."
        : `${item.name}It's lit up and it's back to life.`,
    );
  }

  let zoneSource;
  let zoneX;
  let zoneY;
  let zoneName;
  function zoneAt() {
    const { mode, player, seededWorld, biomeGrid } = getState();
    const x = player.x / SIZE;
    const y = player.y / SIZE;
    if (mode === "survival") {
      const source = biomeGrid ?? seededWorld;
      const tx = Math.floor(x);
      const ty = Math.floor(y);
      if (source && source === zoneSource && tx === zoneX && ty === zoneY)
        return zoneName;
      const name = deps.biomeAt(tx, ty)?.name;
      if (name !== undefined && name !== null) {
        zoneSource = source;
        zoneX = tx;
        zoneY = ty;
        zoneName = name;
        return name;
      }
      // Classic fallback uses exact pixel boundaries within the tile.
      return x < 23 && y > 8 && y < 24
        ? "Woodland Camp"
        : y < 12
          ? "Northern Woods"
          : y > 22
            ? "South Slope"
            : "Woodlands";
    }
    if (x >= 36) return "Sealed Ruins";
    if (y < 12) return x > 17 ? "Redstone Ruins" : "Mosswood";
    if (y > 21) return "Frost Pool";
    return x < 11 ? "Campfire Camp" : "Old Woodland Trail";
  }

  return { target, interact, zoneAt };
}
