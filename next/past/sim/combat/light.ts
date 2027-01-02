import type { Ctx } from "./context";
import type { Bonus, FireState, LightDef, PastState } from "./types";

/**
 * Fire light (card 1.2). The camp and the relay fire each burn fuel;
 * the light radius shrinks as fuel falls. In the light fewer enemies
 * spawn; outside it experience is worth more. The late rise after the
 * timeline ignores the light, so no fire is safe forever.
 */
export function fireRadius(light: LightDef, fire: FireState, bonus: Bonus = {}): number {
  const fraction = Math.min(1, Math.max(0, fire.fuel / light.maxFuel));
  const radius = light.minRadius + (light.maxRadius - light.minRadius) * fraction;
  // Gear can widen the light (card 1.6: the ember lantern, +35%).
  return radius * Math.max(0, 1 + (bonus.lightRadius ?? 0));
}

export function inLight(state: PastState, light: LightDef, x: number, y: number): boolean {
  return state.fires.some((fire) => {
    if (fire.fuel <= 0) return false;
    const radius = fireRadius(light, fire, state.bonus);
    return (x - fire.x) ** 2 + (y - fire.y) ** 2 <= radius * radius;
  });
}

export function heroInLight(ctx: Ctx): boolean {
  const { hero } = ctx.state;
  return inLight(ctx.state, ctx.content.light, hero.x, hero.y);
}

/** Spawn-rate multiplier for timeline spawns at the hero's position. */
export function spawnFactor(ctx: Ctx): number {
  return heroInLight(ctx) ? ctx.content.light.spawnFactorInLight : 1;
}

/** Experience multiplier for gems the hero picks up where they stand. */
export function xpFactor(ctx: Ctx): number {
  return heroInLight(ctx) ? 1 : ctx.content.light.xpMultiplierOutside;
}

export function updateFires(ctx: Ctx, dt: number): void {
  const { state, content } = ctx;
  const light = content.light;
  // Gear can slow the burn (card 1.6: either lantern, 25% slower each).
  const burn = light.burnPerSecond * Math.max(0, 1 + (state.bonus.fuelBurn ?? 0));
  for (const fire of state.fires) {
    fire.fuel = Math.max(0, fire.fuel - burn * dt);
    // Carried wood and charcoal feed a fire when the hero reaches it:
    // all of it, up to a full fire. Fuel that would overflow stays carried.
    if (state.wood <= 0 && state.charcoal <= 0) continue;
    const dx = state.hero.x - fire.x;
    const dy = state.hero.y - fire.y;
    if (dx * dx + dy * dy > light.feedRadius ** 2) continue;
    let room = light.maxFuel - fire.fuel;
    const wood = Math.min(state.wood, Math.floor(room / light.woodFuel));
    room -= wood * light.woodFuel;
    const charcoal = Math.min(state.charcoal, Math.floor(room / light.charcoalFuel));
    if (wood <= 0 && charcoal <= 0) continue;
    state.wood -= wood;
    state.charcoal -= charcoal;
    fire.fuel += wood * light.woodFuel + charcoal * light.charcoalFuel;
    state.events.push({ type: "feed", fire: fire.id, wood, charcoal });
  }
}
