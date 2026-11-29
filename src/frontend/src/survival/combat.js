import {
  applyEnemyHit,
  stepSurvivalSeedEnemy,
} from "../shared/monsterCatalog.js";
import { ObjectPool } from "../systems/combat/projectilePool.ts";
import { hearth } from "../systems/survival/campProjects.ts";
import { raidRules } from "../systems/survival/rhythm.js";
import { insideSurvivalCamp as insideCamp } from "../systems/survival/survivalBiomes.ts";
import { lerp } from "../systems/survival/survivalNoise.ts";
import { SIZE, clamp, distance, point } from "./config.js";

export const ATTACK_PATH_STEP = 3;

const hasLivingEnemy = (enemies, id) =>
  enemies.some((e) => e.id === id && e.hp > 0);

export function createSurvivalCombat(deps) {
  const {
    camp,
    altars,
    gate,
    core,
    commissionBoard,
    landmarks,
    actionTiles,
    keys,
    enemyProjectiles,
    enemyAoeZones,
    nightMobPool,
    contentId,
    getState,
    clearAt,
    move,
    startAction,
    sound,
    impact,
    sparks,
    rect,
    renderHud,
    setMessage,
    say,
    finish,
    healingDrop,
    loadout,
    combatWeapon,
    maxHealth,
    renderAdventureQuests,
    interactCommissions,
    discoverLandmark,
    interactLoot,
    nearIceFishingSpot,
    fishAt,
    nearNightVisitor,
    feedNightGuest,
    interactCell,
    heldTool,
    examineSite,
    cultivatedAt,
    actSurvival,
    attackToward,
    campProjectDone,
    exposeRaider,
    approaches,
    raidRecoveryPaths,
    worldCell,
    sameTile,
    invalidateHeatSources,
    writeSave,
    dropGroundItems,
    tickRaid,
    biomeAt,
    presentElements,
    onDefeated,
    setFlash,
    clearAttackBuffer,
  } = deps;

  const chaseStep = { x: 0, y: 0 };
  const targetCandidates = [
    camp,
    ...altars.map((a) => ({ ...a, type: "altar" })),
    gate,
    core,
    commissionBoard,
    ...landmarks,
    ...actionTiles,
  ];
  const shotPool = new ObjectPool(
    () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, damage: 0 }),
    (shot) => {
      shot.x = 0;
      shot.y = 0;
      shot.vx = 0;
      shot.vy = 0;
      shot.life = 0;
      shot.damage = 0;
      shot.raid = false;
    },
    12,
  );

  function clearCombatPath(from, to, range = distance(from, to)) {
    const steps = Math.max(1, Math.ceil(range / ATTACK_PATH_STEP));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!clearAt(lerp(from.x, to.x, t), lerp(from.y, to.y, t), 1)) {
        return false;
      }
    }
    return true;
  }

  function automaticAttack() {
    const { player, enemies, autoAttackEnabled, pointerPress } = getState();
    if (
      !autoAttackEnabled ||
      player.cooldown > 0 ||
      player.action ||
      pointerPress
    ) {
      return;
    }
    const range = combatWeapon().range;
    let nearest = null;
    let best = Number.POSITIVE_INFINITY;
    for (const enemy of enemies) {
      if (!attackable(enemy)) continue;
      const d = distance(player, enemy);
      if (d > range || d >= best || !clearCombatPath(player, enemy, d))
        continue;
      nearest = enemy;
      best = d;
    }
    if (nearest) attackToward(nearest);
  }

  function attack(dx, dy) {
    const { phase, player, enemies, craftJob } = getState();
    const dirX = dx ?? player.dx;
    const dirY = dy ?? player.dy;
    if (phase !== "play" || player.cooldown > 0 || craftJob) return;
    const stats = loadout()?.stats;
    const weapon = combatWeapon();
    const damage = stats?.damage ?? weapon.power;
    player.cooldown = stats?.delay ?? weapon.delay;
    startAction(
      weapon.ranged ? "shoot" : "attack",
      Math.min(0.22, player.cooldown),
      dirX,
      dirY,
    );
    clearAttackBuffer();
    sound("swing");
    if (weapon.ranged) {
      loadout().arrows.push({
        contentId: contentId("projectile", "arrow"),
        x: player.x,
        y: player.y,
        dx: dirX,
        dy: dirY,
        left: weapon.range,
        damage,
      });
      return;
    }
    let strongest = null;
    for (const enemy of enemies) {
      if (!attackable(enemy)) continue;
      const x = enemy.x - player.x;
      const y = enemy.y - player.y;
      const d = Math.hypot(x, y);
      if (
        d > weapon.range ||
        (d > 10 && (x * dirX + y * dirY) / d < weapon.arc) ||
        !clearCombatPath(player, enemy, d)
      ) {
        continue;
      }
      const result = strikeEnemy(enemy, damage, dirX, dirY);
      if (!strongest || result.power > strongest.power) strongest = result;
    }
    if (strongest) strikeFeedback(strongest, dirX, dirY);
  }

  function target() {
    const { player } = getState();
    let best = null;
    let bestDistance = 26;
    for (const candidate of targetCandidates) {
      const d = distance(player, point(candidate.x, candidate.y));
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
      const fishingTarget = nearIceFishingSpot();
      if (fishingTarget) {
        fishAt(fishingTarget);
        return;
      }
      const visitor = nearNightVisitor();
      if (visitor) {
        feedNightGuest(visitor);
        return;
      }
      const cell = interactCell();
      const tool = heldTool();
      if (examineSite(cell, true)) return;
      if (cell && keys.has("shift") && cultivatedAt(cell.x, cell.y)) {
        actSurvival(cell, "chopPlant");
      } else {
        actSurvival(
          cell,
          tool === "plant" || tool === "fertilize" ? "hand" : tool,
        );
      }
      return;
    }
    const item = target();
    if (!item) {
      say(
        "Press E to interact with the landmark or object close to the map.",
        "denied",
      );
      return;
    }
    if (item.type === "board") {
      interactCommissions();
      return;
    }
    if (item.type === "landmark") {
      discoverLandmark(item);
      return;
    }
    if (item.type === "blessing" || item.type === "treasure") {
      interactLoot(item);
      return;
    }
    if (item.type === "camp") {
      player.hp = maxHealth();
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
      } else if (lit.size === 3) finish(true);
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
    player.hp = Math.min(maxHealth(), player.hp + 2);
    renderHud();
    sound("seal");
    const p = point(item.x, item.y);
    sparks(p.x, p.y - 8, item.color, 18);
    if (lit.size === 3) sound("gate");
    setMessage(
      lit.size === 3
        ? "Three altars have been lit. The east door is open."
        : `${item.name}It's lit up and it's back to life.`,
    );
  }

  function hurtFromEnemy(source, damage) {
    const { phase, player } = getState();
    if (player.hurt > 0 || phase !== "play") return false;
    const dx = player.x - source.x;
    const dy = player.y - source.y;
    const d = Math.hypot(dx, dy) || 1;
    player.hp = Math.max(
      0,
      player.hp - damage * (1 - (loadout()?.stats?.guard ?? 0)),
    );
    player.hurt = 1.05;
    setFlash(0.27);
    renderHud();
    sound("hurt");
    impact("hurt", player.x, player.y, -dx / d, -dy / d);
    move(player, (dx / d) * 14, (dy / d) * 14, 4);
    sparks(player.x, player.y, "#ff8581", 8);
    if (player.hp === 0) finish(false);
    return true;
  }

  const survivalEnemyHooks = {
    tileSize: SIZE,
    moveBy(enemy, dx, dy) {
      const { navigation } = getState();
      if (
        enemy.phase === "chase" &&
        !enemy.retreating &&
        !(enemy.knockbackTimer > 0)
      ) {
        navigation.steer(enemy, dx, dy, chaseStep);
        move(enemy, chaseStep.x, chaseStep.y, 5);
      } else move(enemy, dx, dy, 5);
    },
    emitEvent(type, x) {
      const { player } = getState();
      if (type === "enemy.telegraph") sound("cue", (x - player.x) / 85);
    },
    checkPlayerHit(enemy, reach = 12) {
      const { player } = getState();
      const d = distance(enemy, player);
      return (
        d <= reach &&
        clearCombatPath(enemy, player, d) &&
        hurtFromEnemy(enemy, enemy._def.attackDamage)
      );
    },
    spawnEnemyThreat(enemy, aim, attackDef) {
      const { player } = getState();
      const damage = enemy._def.attackDamage;
      if (attackDef.mode === "aoe") {
        const radius = (attackDef.radiusTiles ?? 1.2) * SIZE;
        enemyAoeZones.push({
          ...aim,
          radius,
          remaining: 0.28,
          raid: !!enemy.raid,
        });
        sparks(aim.x, aim.y, "#ff9072", 12, "magic");
        if (
          distance(aim, player) <= radius &&
          clearCombatPath(enemy, aim) &&
          clearCombatPath(aim, player)
        ) {
          hurtFromEnemy(aim, damage);
        }
        return;
      }
      if (enemyProjectiles.length >= 12) return;
      const dx = aim.x - enemy.x;
      const dy = aim.y - enemy.y;
      const d = Math.hypot(dx, dy) || 1;
      const speed = attackDef.projectileSpeedPxPerSec ?? 100;
      const shot = shotPool.acquire();
      shot.x = enemy.x;
      shot.y = enemy.y;
      shot.vx = (dx / d) * speed;
      shot.vy = (dy / d) * speed;
      shot.life = 2;
      shot.damage = damage;
      shot.raid = !!enemy.raid;
      enemyProjectiles.push(shot);
    },
  };

  function updateEnemyThreats(dt) {
    const { phase, player } = getState();
    for (let i = enemyAoeZones.length - 1; i >= 0; i--) {
      const zone = enemyAoeZones[i];
      zone.remaining -= dt;
      if (zone.remaining <= 0) enemyAoeZones.splice(i, 1);
    }
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      const shot = enemyProjectiles[i];
      const sec = Math.min(dt, shot.life);
      shot.life -= sec;
      const steps = Math.max(
        1,
        Math.ceil((Math.hypot(shot.vx, shot.vy) * sec) / ATTACK_PATH_STEP),
      );
      for (let j = 0; j < steps; j++) {
        shot.x += (shot.vx * sec) / steps;
        shot.y += (shot.vy * sec) / steps;
        if (!clearAt(shot.x, shot.y, 1)) {
          sparks(shot.x, shot.y, "#d4b3e5", 4, "magic");
        } else if (distance(shot, player) <= 7) {
          hurtFromEnemy(shot, shot.damage);
        } else {
          continue;
        }
        shot.life = 0;
        break;
      }
      if (shot.life <= 0) {
        const tail = enemyProjectiles.pop();
        if (tail !== shot) enemyProjectiles[i] = tail;
        shotPool.release(shot);
      }
      if (phase !== "play") return;
    }
  }

  function clearNightThreats(keepEncounters = false) {
    const { enemies } = getState();
    let kept = 0;
    for (const enemy of enemies) {
      if (keepEncounters && enemy.encounterEnemyKey && enemy.hp > 0) {
        enemies[kept++] = enemy;
      } else if (enemy._def) {
        nightMobPool.release(enemy);
      }
    }
    enemies.length = kept;
    while (enemyProjectiles.length) shotPool.release(enemyProjectiles.pop());
    enemyAoeZones.length = 0;
  }

  function releaseRaidProjectiles() {
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      if (enemyProjectiles[i].raid) {
        shotPool.release(enemyProjectiles.splice(i, 1)[0]);
      }
    }
  }

  function enemyUpdate(e, dt) {
    const { player, lit, survival, elapsed, navigation } = getState();
    let stepDt = dt;
    if (e._def) {
      if (e.hp <= 0) return;
      const center = point(camp.x, camp.y);
      const range = distance(e, center) / SIZE;
      if (
        campProjectDone("stakes") &&
        range >= hearth.stakeInnerTiles &&
        range <= hearth.stakeOuterTiles
      ) {
        stepDt *= hearth.stakeSpeedMult;
        if (survival.age >= (e.stakeAt ?? 0)) {
          e.stakeAt = survival.age + hearth.stakeCooldownSec;
          e.hp = Math.max(0, e.hp - hearth.stakeDamage);
          sparks(e.x, e.y, "#dfab79", 4, "metal");
          if (e.hp === 0) {
            if (e.encounterEnemyKey) writeSave();
            return;
          }
        }
      }
      if (e.raid) {
        exposeRaider(e);
        if (e.raidApproachReached === false) {
          const cell = worldCell(e);
          const marker = approaches().marker;
          if (!marker || insideCamp(cell.x, cell.y) || sameTile(cell, marker)) {
            e.raidApproachReached = true;
          }
        }
      }
      const senses = navigation.senses(e, player);
      if (!e.raid && !e.alerted && !senses) return;
      if (senses) e.alerted = true;
      if (
        e.raid &&
        (e.raidApproachReached === false ||
          distance(e, player) > raidRules.heroAggroTiles * SIZE ||
          !e.alerted)
      ) {
        if (range <= raidRules.siegeRangeTiles) {
          survival.fuel = Math.max(
            0,
            survival.fuel - stepDt * raidRules.siegeFuelPerSec,
          );
          if (!survival.fuel) invalidateHeatSources();
        } else {
          const { x, y } = worldCell(e);
          const key = `${x},${y}`;
          const parent =
            approaches().routes.get(key) ?? raidRecoveryPaths().get(key);
          if (parent) {
            const goal = point(parent.x, parent.y);
            const dx = goal.x - e.x;
            const dy = goal.y - e.y;
            const d = Math.hypot(dx, dy);
            const step = Math.min(d, e._def.moveSpeedPxPerSec * stepDt);
            if (d > 0) move(e, (dx / d) * step, (dy / d) * step, 5);
          }
        }
        return;
      }
      const chaseDist =
        e.phase === "chase" ? distance(e, player) : Number.POSITIVE_INFINITY;
      if (chaseDist < 6 * SIZE && !clearCombatPath(e, player, chaseDist)) {
        const scale = (e._def.moveSpeedPxPerSec * stepDt) / (chaseDist || 1);
        survivalEnemyHooks.moveBy(
          e,
          (player.x - e.x) * scale,
          (player.y - e.y) * scale,
        );
      } else stepSurvivalSeedEnemy(e, stepDt, player, survivalEnemyHooks);
      return;
    }
    if (e.hp <= 0 || (e.id === "keeper" && lit.size < 3)) return;
    if (e.stun > 0) {
      e.stun -= stepDt;
      return;
    }
    const x = player.x - e.x;
    const y = player.y - e.y;
    const d = Math.hypot(x, y);
    const keeper = e.id === "keeper";
    const shield = e.id === "shield";
    const elite = e.max > 2;
    const nearby = d < (keeper ? 120 : elite ? 91 : 68);
    if (survival && nearby && !e.alerted)
      e.alerted = navigation.senses(e, player);
    if (!nearby && !e.wind && !e.charge) e.alerted = false;
    const close = nearby && (!survival || e.alerted);
    if (shield) {
      e.exposed = Math.max(0, (e.exposed ?? 0) - stepDt);
      if (close && d > 0 && !e.wind && !e.charge) {
        const facing = e.shieldAngle ?? Math.PI;
        const difference = Math.atan2(y, x) - facing;
        const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
        e.shieldAngle = facing + clamp(turn, -3 * stepDt, 3 * stepDt);
      }
    }
    e.rest = Math.max(0, e.rest - stepDt);
    if (e.charge > 0) {
      e.charge = Math.max(0, e.charge - stepDt);
      move(e, e.lastDX * 118 * stepDt, e.lastDY * 118 * stepDt, 5);
      if (shield && e.charge === 0) e.exposed = 0.85;
    } else if (e.wind > 0) {
      e.wind = Math.max(0, e.wind - stepDt);
      if (e.wind <= 0) {
        e.charge = 0.27;
        e.rest = 1.35;
      }
    } else if (close && distance(e, e.home) < 126) {
      if (elite && d > (shield ? 7 : 18) && d < 60 && e.rest === 0) {
        e.wind = 0.48;
        e.lastDX = x / d;
        e.lastDY = y / d;
        sound("cue", (e.x - player.x) / 85);
      } else if (d > 2) {
        const speed = keeper ? 42 : elite ? 34 : e.id === "bat" ? 42 : 30;
        const mx = (x / d) * speed * stepDt;
        const my = (y / d) * speed * stepDt;
        if (survival) {
          navigation.steer(e, mx, my, chaseStep);
          move(e, chaseStep.x, chaseStep.y, 4);
        } else move(e, mx, my, 4);
      }
    } else {
      const angle = elapsed * 0.78 + e.index * 1.7;
      const tx = e.home.x + Math.cos(angle) * 11;
      const ty = e.home.y + Math.sin(angle) * 11;
      const len = Math.hypot(tx - e.x, ty - e.y);
      if (len > 1) {
        move(
          e,
          ((tx - e.x) / len) * 20 * stepDt,
          ((ty - e.y) / len) * 20 * stepDt,
          4,
        );
      }
    }
    if (distance(e, player) < (keeper ? 15 : 12)) {
      hurtFromEnemy(e, keeper && e.charge > 0 ? 2 : 1);
    }
  }

  function zoneAt() {
    const { mode, player } = getState();
    const x = player.x / SIZE;
    const y = player.y / SIZE;
    if (mode === "survival") {
      return (
        biomeAt(Math.floor(x), Math.floor(y))?.name ??
        (x < 23 && y > 8 && y < 24
          ? "Woodland Camp"
          : y < 12
            ? "Northern Woods"
            : y > 22
              ? "South Slope"
              : "Woodlands")
      );
    }
    if (x >= 36) return "Sealed Ruins";
    if (y < 12) return x > 17 ? "Redstone Ruins" : "Mosswood";
    if (y > 21) return "Frost Pool";
    return x < 11 ? "Campfire Camp" : "Old Woodland Trail";
  }

  function attackable(enemy) {
    const { lit } = getState();
    return enemy.hp > 0 && (enemy.id !== "keeper" || lit.size === 3);
  }

  function shieldRaised(enemy) {
    return (
      enemy.id === "shield" &&
      !enemy.wind &&
      !enemy.charge &&
      !(enemy.exposed > 0)
    );
  }

  function sparkCombatHit(x, y, finishing, dx, dy) {
    sparks(x, y, "#ffe1a3", finishing ? 15 : 9, "metal", dx, dy);
  }

  function defeatFeedback(enemy) {
    onDefeated();
    sparks(enemy.x, enemy.y, "#fd9c72", 13, "ember");
  }

  function strikeEnemy(enemy, damage, dx, dy) {
    if (enemy._def) return strikeSurvivalEnemy(enemy, damage, dx, dy);
    const { drops } = getState();
    const angle = enemy.shieldAngle ?? Math.PI;
    if (
      shieldRaised(enemy) &&
      -(Math.cos(angle) * dx + Math.sin(angle) * dy) > 0.5
    ) {
      sparks(enemy.x, enemy.y - 6, "#eac997", 6, "metal", -dx, -dy);
      return { power: 0, x: enemy.x, y: enemy.y };
    }
    const isKeeper = enemy.id === "keeper";
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.stun = isKeeper ? 0.15 : 0.22;
    enemy.wind = 0;
    enemy.charge = 0;
    enemy.rest = 0.55;
    const power = enemy.hp > 0 ? 1 : isKeeper ? 3 : 2;
    const shove = isKeeper ? 4 : power === 2 ? 10 : 7;
    move(enemy, dx * shove, dy * shove, 4);
    sparkCombatHit(enemy.x, enemy.y - 4, power !== 1, dx, dy);
    if (enemy.hp === 0) {
      defeatFeedback(enemy);
      if (enemy.max > 2 && !isKeeper) drops.push(healingDrop(enemy));
      const altar = altars.find((value) => value.guard === enemy.id);
      if (altar) {
        setMessage(
          `${altar.region}The guards have fallen. Now we can light the altar.`,
        );
      }
      if (isKeeper) {
        setMessage(
          "Ashes guard down. Close to the fire, press E to get it back.",
        );
      }
      if (enemy.id === "shield") {
        setMessage("The shield has been defeated. the camp is commissioned.");
      }
      renderAdventureQuests();
    }
    return { power, x: enemy.x, y: enemy.y };
  }

  function strikeSurvivalEnemy(enemy, damage, dx, dy) {
    const { player, survival, drops, navigation } = getState();
    enemy.playerInteracted = true;
    applyEnemyHit(enemy, damage, player, {
      config: enemy._def,
      emitEvent(type, x, y, payload) {
        if (type === "combat.hit") {
          sparkCombatHit(x, y - 4, payload.kind !== "strike", dx, dy);
        }
      },
      onEnemyKilled(targetEnemy) {
        defeatFeedback(targetEnemy);
        const loot =
          targetEnemy.max <= 2
            ? { berry: 1 }
            : targetEnemy.max <= 4
              ? { wood: 1 }
              : { fur: 1 };
        dropGroundItems(targetEnemy, loot);
        if (targetEnemy.max > 4) drops.push(healingDrop(targetEnemy));
      },
    });
    enemy.hp = Math.max(0, enemy.hp);
    if (enemy.hp === 0 && (enemy.encounterEnemyKey || enemy.raid)) {
      if (enemy.raid) tickRaid();
      writeSave();
    }
    if (survival.stock.emberBlade > 0) {
      const cell = worldCell(enemy);
      const events = [];
      navigation.ignite(cell.x, cell.y, events);
      presentElements(events);
      enemy.knockbackVx *= 1.45;
      enemy.knockbackVy *= 1.45;
      enemy.knockbackTimer = 0.18;
      sparks(enemy.x, enemy.y - 4, "#ff8a4c", 8, "ember", dx, dy);
    }
    return { power: enemy.hp > 0 ? 1 : 2, x: enemy.x, y: enemy.y };
  }

  function strikeFeedback(result, dx, dy) {
    const { player } = getState();
    if (result.power === 0) {
      sound("block", (result.x - player.x) / 48);
      setMessage(
        "Shields are blocking the front. Go around the back, or wait until it hits the back.",
      );
      return;
    }
    const kind = ["", "strike", "finisher", "boss"][result.power];
    impact(kind, result.x, result.y, dx, dy);
    sound(kind === "strike" ? "hit" : kind, (result.x - player.x) / 48);
  }

  function advanceArrows(dt) {
    const { enemies, hitStop } = getState();
    const gear = loadout();
    if (!gear) return;
    for (let i = gear.arrows.length - 1; i >= 0; i--) {
      const arrow = gear.arrows[i];
      const travel = Math.min(arrow.left, 210 * dt);
      let spent = 0;
      let done = false;
      while (spent < travel) {
        const step = Math.min(ATTACK_PATH_STEP, travel - spent);
        const x = arrow.x + arrow.dx * step;
        const y = arrow.y + arrow.dy * step;
        spent += step;
        if (!clearAt(x, y, 1)) {
          sparks(
            arrow.x,
            arrow.y - 4,
            "#c4b49a",
            4,
            "wood",
            -arrow.dx,
            -arrow.dy,
          );
        } else {
          arrow.x = x;
          arrow.y = y;
          const enemy = enemies.find(
            (e) =>
              attackable(e) &&
              distance(e, arrow) < (e.id === "keeper" ? 12 : 8),
          );
          if (!enemy) continue;
          strikeFeedback(
            strikeEnemy(enemy, arrow.damage, arrow.dx, arrow.dy),
            arrow.dx,
            arrow.dy,
          );
        }
        done = true;
        break;
      }
      arrow.left -= spent;
      if (done || arrow.left <= 0) gear.arrows.splice(i, 1);
      if (hitStop > 0) return;
    }
  }

  function drawArrows() {
    const gear = loadout();
    if (!gear) return;
    for (const arrow of gear.arrows) {
      for (let i = 0; i < 8; i++) {
        rect(
          i < 2 ? "#f8e3b1" : "#bc966b",
          arrow.x - arrow.dx * i,
          arrow.y - 5 - arrow.dy * i,
          1,
          1,
        );
      }
    }
  }

  return {
    clearCombatPath,
    automaticAttack,
    attack,
    target,
    interact,
    hurtFromEnemy,
    updateEnemyThreats,
    clearNightThreats,
    releaseRaidProjectiles,
    enemyUpdate,
    zoneAt,
    attackable,
    shieldRaised,
    strikeEnemy,
    strikeSurvivalEnemy,
    strikeFeedback,
    advanceArrows,
    drawArrows,
  };
}
