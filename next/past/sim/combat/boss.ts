import { type Ctx, moveBody } from "./context";
import { addShot } from "./shots";
import { pace, spawnEnemy } from "./spawn";
import type { BossAttack, Enemy } from "./types";

const CAST_DELAY = 0.6;
/** Fans and rings wait until the hero is at least this far away. */
const MIN_CAST_RANGE = 90;
const DASH_STOP = 70;
const RECOVER = 0.7;

type Volley = Extract<BossAttack, { type: "fan" | "ring" | "slam" }>;

function fire(ctx: Ctx, boss: Enemy, attack: Volley, fired: number): void {
  const { state, content } = ctx;
  const { hero } = state;
  const damage = attack.damage * (boss.damage / content.bosses[boss.type].damage);
  if (attack.type === "slam") {
    state.telegraphs.push({ x: hero.x, y: hero.y, radius: attack.radius, left: attack.delay, damage });
    return;
  }
  const aim = Math.atan2(hero.y - boss.y, hero.x - boss.x);
  for (let i = 0; i < attack.count; i++) {
    const angle =
      attack.type === "fan"
        ? aim + (i / Math.max(1, attack.count - 1) - 0.5) * ((attack.spread * Math.PI) / 180)
        : attack.spin * fired + (i / attack.count) * Math.PI * 2;
    addShot(state, {
      kind: "enemy",
      weapon: boss.type,
      x: boss.x,
      y: boss.y,
      vx: Math.cos(angle) * attack.speed,
      vy: Math.sin(angle) * attack.speed,
      angle,
      radius: content.rules.combat.enemyShotRadius,
      damage,
      life: attack.life,
    });
  }
}

function startVolleys(ctx: Ctx, boss: Enemy, index: number): void {
  const attack = ctx.content.bosses[boss.type].attacks[index] as Volley;
  const total = attack.type === "slam" ? attack.count : attack.volleys;
  fire(ctx, boss, attack, 0);
  boss.volleys[index] = { left: total - 1, wait: attack.interval, fired: 1 };
}

/** Starts the next ready attack. Returns false when the boss should keep walking. */
function begin(ctx: Ctx, boss: Enemy, distance: number, dt: number): boolean {
  const def = ctx.content.bosses[boss.type];
  const pace = boss.enraged ? def.rage.cooldownMul : 1;
  for (let i = 0; i < def.attacks.length; i++) {
    const attack = def.attacks[i];
    boss.cooldowns[i] -= dt;
    if (boss.cooldowns[i] > 0) continue;
    const ranged = attack.type === "fan" || attack.type === "ring";
    if (ranged && distance < MIN_CAST_RANGE) continue;
    boss.cooldowns[i] = attack.cooldown * pace;
    boss.attack = i;
    if (attack.type === "dash") {
      boss.phase = "windup";
      boss.timer = attack.windup;
      return true;
    }
    if (ranged) {
      boss.phase = "cast";
      boss.timer = CAST_DELAY;
      return true;
    }
    if (attack.type === "slam") startVolleys(ctx, boss, i);
    else {
      for (let n = 0; n < attack.count; n++) {
        const a = (n / attack.count) * Math.PI * 2;
        spawnEnemy(ctx, attack.enemy, { x: boss.x + Math.cos(a) * attack.radius, y: boss.y + Math.sin(a) * attack.radius });
      }
    }
  }
  return false;
}

export function updateBoss(ctx: Ctx, boss: Enemy, dt: number): void {
  const def = ctx.content.bosses[boss.type];
  const { hero } = ctx.state;
  const dx = hero.x - boss.x;
  const dy = hero.y - boss.y;
  const distance = Math.hypot(dx, dy) || 1;
  if (!boss.enraged && boss.hp <= boss.maxHp * def.rage.hpFraction) {
    boss.enraged = true;
    boss.cooldowns = boss.cooldowns.map((cd) => cd * def.rage.cooldownMul);
  }
  boss.volleys.forEach((volley, i) => {
    if (volley.left <= 0) return;
    volley.wait -= dt;
    if (volley.wait > 0) return;
    const attack = def.attacks[i] as Volley;
    fire(ctx, boss, attack, volley.fired++);
    volley.left--;
    volley.wait = attack.interval;
  });
  boss.timer -= dt;
  if (boss.phase === "move") {
    // A positive timer here is the rest after a dash.
    if (boss.timer > 0 || begin(ctx, boss, distance, dt)) return;
    const speed = boss.speed * pace(ctx) * (boss.enraged ? def.rage.speedMul : 1);
    moveBody(ctx.world, boss, (dx / distance) * speed * dt, (dy / distance) * speed * dt);
  } else if (boss.phase === "windup") {
    if (boss.timer > 0) return;
    const attack = def.attacks[boss.attack] as Extract<BossAttack, { type: "dash" }>;
    boss.phase = "dash";
    boss.timer = attack.time;
    boss.vx = (dx / distance) * attack.speed;
    boss.vy = (dy / distance) * attack.speed;
  } else if (boss.phase === "dash") {
    moveBody(ctx.world, boss, boss.vx * dt, boss.vy * dt);
    if (boss.timer > 0 && distance >= DASH_STOP) return;
    boss.phase = "move";
    boss.timer = RECOVER;
  } else if (boss.timer <= 0) {
    boss.phase = "move";
    startVolleys(ctx, boss, boss.attack);
  }
}
