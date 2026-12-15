import animationFrames from "../data/survivalAnimationFrames.json";
import { lerp } from "../systems/survival/survivalNoise.ts";
import {
  deep,
  heroArt,
  heroCloth,
  ink,
  ivory,
  slate,
} from "./characterSprites.js";
import { itemArt } from "./itemSprites.js";

const { walkFrames, actionFrames } = animationFrames;
function equippedBase(gear, slot) {
  if (!gear) return undefined;
  const id = gear.equipped[slot];
  const { inventory } = gear;
  for (let i = 0; i < inventory.length; i++) {
    const item = inventory[i];
    if (item.id === id) return item.base;
  }
}

export function createRendererHero(deps, links) {
  const { ctx, getState, heldQuickItem, heldTool, loadout, combatWeapon } =
    deps;
  function hero() {
    const { mode, survival, player, tick, flash, reducedMotion } = getState();
    const { x, y } = player;
    if (
      !reducedMotion &&
      player.hurt > 0 &&
      flash === 0 &&
      Math.floor(tick * 13) % 2 === 0
    )
      return;
    const action = player.action;
    const dx = action?.dx ?? player.dx;
    const dy = action?.dy ?? player.dy;
    const side = dx < 0 ? -1 : 1;
    const face =
      Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? "back" : "front") : "side";
    const frame =
      walkFrames[
        player.moving ? Math.floor((player.walk / 40) * walkFrames.length) : 0
      ];
    const [, , bob, arm] = frame;
    const poses = action && actionFrames[action.kind];
    const progress = action ? action.elapsed / action.duration : 0;
    const pose =
      poses?.[Math.min(poses.length - 1, Math.floor(progress * poses.length))];
    const gear = loadout();
    const idleTool =
      mode === "survival" && heldTool() === "water" ? "can" : null;
    const heldItem =
      mode === "survival" && !idleTool && !action ? heldQuickItem() : null;
    const blade =
      equippedBase(gear, "weapon") ??
      (survival?.stock.emberBlade > 0
        ? "emberBlade"
        : survival?.stock.ironEdge > 0
          ? "sword"
          : "worn");
    const weaponId = (action ? action.tool : idleTool) ?? blade;
    const armor =
      flash > 0.13 ? "hurt" : (equippedBase(gear, "armor") ?? "cloak");
    const boot = equippedBase(gear, "boots");
    const bootColor =
      boot === "runner"
        ? "#a47754"
        : boot === "swift"
          ? "#8eb8c2"
          : mode === "survival" && survival?.stock.trailBoots > 0
            ? "#d1b780"
            : "#a9bbb6";
    links.shadow(x, y, 15);
    const lift = pose?.[3] ?? bob;
    const handX = pose
      ? x + dx * pose[0] + (face === "side" ? 0 : 3)
      : x + side * 5;
    const handY = pose ? y + dy * pose[0] * 0.63 + pose[1] : y - 3 + bob;
    const heading = pose ? Math.atan2(dy, dx) : 0;
    const angle = pose ? heading + Math.PI / 2 + pose[2] : side * arm;
    const drawHand = () => {
      if (pose) {
        const shoulderX = x + Math.sign(handX - x) * 3;
        const shoulderY = y - 4 + lift;
        for (let i = 1; i <= 3; i++) {
          links.rect(
            ink,
            lerp(shoulderX, handX, i / 4) - 1,
            lerp(shoulderY, handY, i / 4) - 1,
            3,
            3,
          );
          links.rect(
            heroCloth[armor].b,
            lerp(shoulderX, handX, i / 4),
            lerp(shoulderY, handY, i / 4) - 1,
            2,
            2,
          );
        }
      }
      if (heldItem) {
        ctx.drawImage(
          itemArt[heldItem.key].image,
          Math.round(handX) - 4,
          Math.round(handY) - 5,
          8,
          8,
        );
      } else links.heldWeapon(weaponId, handX, handY, side, angle);
      links.rect("#dba27d", handX - 1, handY - 1, 2, 2);
    };
    if (face === "back") drawHand();
    for (let foot = 0; foot < 2; foot++) {
      const [offsetX, offsetY] = frame[foot];
      const footY = y + 1 + (pose ? 0 : offsetY);
      const footX = x + offsetX - 1 + (face === "side" ? side : 0);
      links.rect(ink, footX - 1, footY - 2, 4, 5);
      links.rect(deep, footX, footY - 2, 2, 2);
      links.rect(bootColor, footX, footY, 3, 1);
      links.rect(slate, footX, footY + 1, 3, 1);
    }
    links.sprite(
      heroArt[armor][face],
      x + (pose ? Math.round(dx * lift) : 0),
      y + lift,
      face === "side" && side < 0,
    );
    if (face !== "back") drawHand();
    if (action?.kind === "attack" && progress < 0.7) {
      const weapon = combatWeapon();
      const swingHeading = pose ? heading : Math.atan2(dy, dx);
      const span = weapon.arc > 0.4 ? 1.25 : weapon.arc < 0 ? 2.55 : 1.92;
      ctx.save();
      ctx.globalAlpha = 1 - progress / 0.7;
      for (let i = 0; i < 11; i++) {
        const edge = i / 10;
        const swingAngle =
          swingHeading + (edge - 0.5) * span + (progress - 0.12) * 0.7;
        const radius = weapon.range * (0.48 + progress * 0.32 + edge * 0.07);
        links.rect(
          i > 5 ? ivory : weapon.color,
          x + Math.cos(swingAngle) * radius,
          y - 5 + Math.sin(swingAngle) * radius,
          2,
          i > 5 ? 2 : 1,
        );
      }
      ctx.restore();
    }
  }

  return { hero };
}
