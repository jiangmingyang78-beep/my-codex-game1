import { climateForDay } from "../core/cyclePressureSystem.ts";
import { currentFolklore } from "../systems/myth/folkloreWeather.ts";
import {
  beginTenguGust,
  burnDiya,
  carriesMythItem,
  chargeVajra,
  diyaLit,
  gearEffect,
  ghostLanternLit,
  hangTeruTeru,
  spendVajraCharge,
  toggleDiya,
  toggleFoxLantern,
} from "../systems/myth/mythEquipment.ts";
import { snowShelterAt } from "../systems/myth/ritualFacilities.ts";
import { activeSite } from "../systems/omens/investigation.js";
import { SIZE } from "./config.js";
import { withSaveWarning } from "./saveWarning.js";

const fan = gearEffect("tengu_uchiwa");
const vajra = gearEffect("vajra_rod");
const diya = gearEffect("agni_diya");
const foxfireRadius = 3;
const lightsByCarrier = new WeakMap();

export function tickMythGear(run, before, day, dt) {
  const { survival, player, weatherMods } = run;
  const active = currentFolklore(survival.myth, survival.age);
  const indra = active?.id === "indra_downpour";
  const { season } = climateForDay(day);
  const storm =
    indra || season.id === "monsoon" || weatherMods.weatherId === "dry_thunder";
  const { x, y } = run.worldCell(player);
  const inside = snowShelterAt(survival.myth, x, y, survival.age).sheltered;
  chargeVajra(survival, before, day, storm && !inside, indra);
  const lamp = survival.myth.equipment?.agni_diya;
  const wasLit = lamp?.lit;
  burnDiya(survival, dt);
  if (wasLit && !lamp.lit) {
    run.say("Agni's Diya ran out of fuel. Use Homa Ghee to relight it.", "cue");
  }
  if (
    carriesMythItem(survival.stock, "peachwood_charm") &&
    survival.survivalCondition.sanity < 30
  )
    weatherMods.spawnRateMult *= gearEffect("peachwood_charm").spawnMultiplier;
  if (
    (survival.myth.equipment?.tengu_uchiwa?.fogUntilAgeSec ?? 0) > survival.age
  )
    weatherMods.fogAlpha = 0;
}

function nearbyEffects(run, dx, dy, range, arc, apply) {
  const { player, enemies } = run;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const x = e.x - player.x;
    const y = e.y - player.y;
    const d = Math.hypot(x, y);
    if (d > 0 && d <= range && (x * dx + y * dy) / d >= arc)
      apply(e, x / d, y / d);
  }
}

function swingVajra(run, dx, dy) {
  const { survival, player } = run;
  if (
    run.heldQuickItem()?.key !== "vajra_rod" ||
    !survival ||
    !spendVajraCharge(survival)
  )
    return false;
  player.cooldown = 0.55;
  run.startAction("attack", 0.22, dx, dy);
  let reached = 0;
  nearbyEffects(run, dx, dy, vajra.arcRadius * SIZE, -1, (e, x, y) => {
    reached++;
    e.exposed = Math.max(e.exposed ?? 0, 1.25);
    e.stun = Math.max(e.stun ?? 0, 0.5);
    run.strikeEnemy(e, vajra.arcDamage, x, y, true);
  });
  run.sparks(player.x, player.y - 5, "#a2cfff", 12, "magic");
  const outcome = reached
    ? `Arc reached ${reached} ${reached === 1 ? "enemy" : "enemies"}.`
    : "No enemies in range.";
  run.say(
    withSaveWarning(`Vajra Rod spent 1 charge. ${outcome}`, run.writeSave()),
    "cue",
  );
  return true;
}

function blowGust(run, cell) {
  if (!beginTenguGust(run.survival))
    return "The fan needs more fullness or time to recover.";
  const { player } = run;
  const from = run.worldCell(player);
  const aimX = cell.x - from.x;
  const aimY = cell.y - from.y;
  const length = Math.hypot(aimX, aimY);
  const dx = length ? aimX / length : player.dx;
  const dy = length ? aimY / length : player.dy;
  const events = [];
  let extinguished = 0;
  for (let y = -fan.rangeTiles; y <= fan.rangeTiles; y++) {
    for (let x = -fan.rangeTiles; x <= fan.rangeTiles; x++) {
      const d = Math.hypot(x, y);
      if (d > fan.rangeTiles || (d > 0 && (x * dx + y * dy) / d < 0.45))
        continue;
      if (run.elementGrid.at(from.x + x, from.y + y)?.burning) {
        run.elementGrid.blastGround(from.x + x, from.y + y, false, events);
        extinguished++;
      }
    }
  }
  nearbyEffects(run, dx, dy, fan.rangeTiles * SIZE, 0.45, (e, x, y) => {
    const steps = Math.ceil(fan.knockbackTiles * 4);
    for (let i = 0; i < steps; i++)
      run.move(e, (x * SIZE) / 4, (y * SIZE) / 4, 4);
  });
  run.presentElements(events);
  if (!extinguished) return "Tengu Fan: Gust released.";
  return `Tengu Fan put out ${extinguished} burning tile${extinguished === 1 ? "" : "s"}.`;
}

export function activateMythTool(run, id, cell) {
  const { survival, dailyClock, player } = run;
  if (!id || !carriesMythItem(survival.stock, id)) return false;
  let message;
  switch (id) {
    case "agni_diya": {
      const lit = toggleDiya(survival);
      message =
        lit === null
          ? "The lamp needs Homa Ghee."
          : lit
            ? "Agni's Diya is lit."
            : "Agni's Diya is out.";
      break;
    }
    case "kitsunebi_lantern":
      message =
        toggleFoxLantern(survival) === "ghost"
          ? `Kitsunebi Lantern lit. ${foxfireRadius}-tile light radius; no fuel needed.`
          : "Kitsunebi Lantern off.";
      break;
    case "tengu_uchiwa":
      message = blowGust(run, cell);
      break;
    case "teru_teru_bozu": {
      const value = hangTeruTeru(survival.myth, dailyClock.day);
      message =
        value === 0
          ? "Normal rain chances return tomorrow."
          : value > 0
            ? "From tomorrow, the charm makes rain less likely."
            : "From tomorrow, the inverted charm makes rain more likely.";
      break;
    }
    case "vajra_rod":
      if (swingVajra(run, player.dx, player.dy)) return true;
      message = "The Vajra has no stored lightning.";
      break;
    default:
      return false;
  }
  run.survivalHud();
  run.say(withSaveWarning(message, run.writeSave()), "cue");
  return true;
}

export function mythGearLights(survival, player, sources) {
  const oil = diyaLit(survival);
  const fox = ghostLanternLit(survival);
  if (!oil && !fox) return;
  let lights = lightsByCarrier.get(survival);
  if (!lights) {
    lights = {
      oil: {
        id: "agni-diya",
        radius: diya.lightRadius * SIZE,
        color: [255, 176, 82],
      },
      fox: {
        id: "ghost-lantern",
        radius: foxfireRadius * SIZE,
        color: [91, 224, 190],
      },
      seam: { id: "revealed-seam", radius: 14, color: [155, 242, 225] },
    };
    lightsByCarrier.set(survival, lights);
  }
  if (oil) {
    lights.oil.x = player.x;
    lights.oil.y = player.y;
    sources.push(lights.oil);
  }
  if (fox) {
    lights.fox.x = player.x;
    lights.fox.y = player.y;
    sources.push(lights.fox);
    const site = survival.omens && activeSite(survival.omens);
    if (site) {
      const x = (site.x + 0.5) * SIZE;
      const y = (site.y + 0.5) * SIZE;
      if (
        Math.hypot(x - player.x, y - player.y) <=
        gearEffect("kitsunebi_lantern").revealRadius * SIZE
      ) {
        lights.seam.x = x;
        lights.seam.y = y;
        sources.push(lights.seam);
      }
    }
  }
}
