export async function installProbe() {
  const live = (path) =>
    performance.getEntriesByType("resource").findLast((e) => new URL(e.name).pathname === path)?.name ?? path;
  const { RunSession } = await import(live("/src/game/session/RunSession.ts"));
  const { EntityViews } = await import(live("/src/game/world/EntityViews.ts"));
  const { InputController } = await import(live("/src/game/input/InputController.ts"));
  const { toVfxEvent } = await import(live("/src/core/vfxBridge.ts"));
  const q = (window.adventureQA = {
    session: null, texture: "", events: [], effects: [],
    steps: 0,
    inputCounts: { attack: 0, interact: 0, pause: 0 },
  });
  q.messages=[];
  const {ToastManager}=await import(live("/src/game/ui/ToastManager.ts"));
  const push=ToastManager.prototype.push;
  ToastManager.prototype.push=function(input){
    const item=push.call(this,input);
    if(item)q.messages.push(input.label);
    return item;
  };
  const advance = RunSession.prototype.advance;
  const sync = EntityViews.prototype.sync;
  const poll = InputController.prototype.poll;
  InputController.prototype.poll = function () {
    const input = poll.call(this);
    if (input.pausePressed) q.inputCounts.pause++;
    return input;
  };
  RunSession.prototype.advance = function (...args) {
    q.session = this;
    const out = advance.apply(this, args);
    q.steps++;
    if (args[1]?.interactPressed) q.inputCounts.interact++;
    if (out.events.some((event) => event.type === "combat.swing")) q.inputCounts.attack++;
    q.events.push(...out.events);
    q.effects.push(...out.events.map(toVfxEvent).filter(Boolean));
    return out;
  };
  EntityViews.prototype.sync = function (...args) {
    sync.apply(this, args);
    q.texture = this.hero.texture.key;
  };
}

export async function teleport(target) {
  const { state, sys } = window.adventureQA.session;
  const p = target.campfire
    ? sys.world.campfire
    : target.node
    ? sys.world.objectList.find(
        (o) =>
          o.regionId === target.region &&
          o.kind === "node" &&
          o.itemId === target.node &&
          !state.changesByObjectId[o.id]?.gathered,
      )
    : target.id
      ? sys.world.objects.get(target.id)
      : target;
  Object.assign(state.hero, {
    x: p.x + (target.dx ?? 0),
    y: p.y + (target.dy ?? 0),
    hp: 6,
    invulnerableSec: 4,
    attackCooldownSec: 0,
  });
}

export async function shield() {
  const { state, sys } = window.adventureQA.session;
  const enemy = state.enemiesById.camp_frost_rat;
  const x = 34.5 * sys.data.tileSize;
  const y = 24.5 * sys.data.tileSize;
  sys.data.enemies.get(enemy.enemyId).specialKey = "front_shield";
  Object.assign(enemy, { x, y, dirX: -1, dirY: 0, cooldownSec: 4, homeX:x,homeY:y,phase: "chase" });
  Object.assign(state.hero, { x: x - 15, y, facingX: 1, facingY: 0, attackCooldownSec: 0 });
  return enemy.hp;
}

export async function prepareMill() {
  const q = window.adventureQA;
  const { state, sys } = q.session;
  delete sys.data.enemies.get("frost_rat").specialKey;
  const boss = state.enemiesById.mill_overseer_spawn;
  Object.assign(boss, { phase: "recovery", phaseSec: 1, hp: 1 });
  Object.assign(state.hero, {
    x: boss.x - 15,
    y: boss.y,
    facingX: 1,
    facingY: 0,
    attackCooldownSec: 0,
    invulnerableSec: 4,
  });
}

export async function prepareRidge() {
  const { createBossFsm } = await import("/src/systems/combat/bossFsm.ts");
  const { bossProfileAtHealth } = await import("/src/systems/combat/bossMoves.ts");
  const { state, sys } = window.adventureQA.session;
  const boss = state.enemiesById.ridge_warden;
  boss.hp = 12;
  boss.bossFsm = {
    ...createBossFsm(),
    phase: "combo",
    segment: 2,
    remainingSec: 0.01,
    profile: bossProfileAtHealth(sys.data.enemies.get(boss.enemyId), boss.hp),
  };
  Object.assign(boss, { aimX: boss.x, aimY: boss.y });
  Object.assign(state.hero, { x: boss.x - 16, y: boss.y, facingX: 1, facingY: 0, invulnerableSec: 4 });
}
