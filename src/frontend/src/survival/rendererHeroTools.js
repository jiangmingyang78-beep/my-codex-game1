import { deep, ink, ivory, shade, silver, slate } from "./characterSprites.js";

const workTools = ["axe", "pick", "hoe", "hammer", "copperPick"];
const bowLimb = [
  [1, 0],
  [2, 1],
  [3, 2],
  [4, 3],
  [4, 4],
  [4, 5],
  [3, 6],
  [2, 7],
  [1, 8],
];
const axeHead = [
  [1, -2],
  [2, -3],
  [3, -3],
  [4, -2],
  [4, -1],
  [3, 0],
  [2, 0],
];

export function createRendererHeroTools(deps, links) {
  const { contentId, getState } = deps;
  let lastToolAngle;
  let toolCos = 1;
  let toolSin = 0;
  function startAction(kind, duration, dx, dy, tool) {
    const { player } = getState();
    player.action = { kind, duration, elapsed: 0, dx, dy, tool };
    if (tool && tool !== "hand") {
      player.action.contentId = contentId(
        tool === "copperPick" ? "stock" : "tool",
        tool,
      );
    }
  }

  function actionAt(kind, at, tool) {
    const { player } = getState();
    const dx = at.x - player.x;
    const dy = at.y - player.y;
    const d = Math.hypot(dx, dy);
    startAction(
      kind,
      kind === "chop" ? 0.29 : 0.25,
      d ? dx / d : player.dx,
      d ? dy / d : player.dy,
      tool,
    );
  }

  function heldWeapon(weapon, x, y, side, angle) {
    if (!Object.is(angle, lastToolAngle)) {
      lastToolAngle = angle;
      toolCos = Math.cos(angle);
      toolSin = Math.sin(angle);
    }
    const cos = toolCos;
    const sin = toolSin;
    const at = (color, dx, dy) => {
      const horizontal = dx * side;
      const vertical = dy - 6;
      links.rect(
        color,
        x + horizontal * cos - vertical * sin,
        y + horizontal * sin + vertical * cos,
        1,
        1,
      );
    };
    if (weapon === "hand") return;
    if (weapon === "can") {
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) at(i === 0 ? silver : shade, j - 1, i + 4);
      }
      at(slate, 2, 5);
      at(silver, 3, 4);
      at("#abc1c4", 3, 3);
      return;
    }
    if (weapon === "pan") {
      for (let i = -2; i < 2; i++) at(silver, i, 4);
      for (let i = -1; i < 3; i++) at(deep, i, 5);
      at(slate, 4, 5);
      at("#a98969", 5, 5);
      return;
    }
    if (weapon === "bow") {
      for (let i = 0; i < 9; i++) at("#dac29a", 0, i);
      for (const [dx, dy] of bowLimb) {
        at(dy < 5 ? "#c29862" : "#895e46", dx, dy);
      }
      at(ivory, 3, 4);
      return;
    }
    const work = workTools.includes(weapon);
    const ember = weapon === "emberBlade";
    const height = weapon === "dagger" ? 6 : weapon === "spear" ? 11 : 8;
    for (let i = 0; i < height; i++) {
      at(ink, 0, i - 1);
      at(
        weapon === "spear" || work
          ? "#ad8053"
          : i < height - 3
            ? ember
              ? "#ff8a4c"
              : silver
            : "#8b6149",
        1,
        i - 1,
      );
      if (i < height - 3 && weapon !== "spear" && !work) at(ivory, 2, i - 1);
      if ((weapon === "sword" || ember) && i > 0 && i < height - 3) {
        at(ember ? "#b24e42" : slate, 3, i - 1);
      }
    }
    if (weapon === "axe") {
      for (const [dx, dy] of axeHead) {
        at(dx === 4 ? ivory : slate, dx, dy);
      }
    } else if (work) {
      for (let n = -2; n <= 3; n++) {
        at(weapon === "copperPick" ? "#cc8b61" : n < 1 ? silver : slate, n, -2);
      }
      if (weapon === "pick" || weapon === "copperPick") {
        at(weapon === "copperPick" ? "#e3a87c" : ivory, -2, -1);
        at(slate, 3, -1);
      } else {
        at(slate, 2, -1);
        at(silver, 3, -1);
      }
    } else if (weapon === "spear") {
      at(ivory, 1, -4);
      at(silver, 2, -3);
      at(ivory, 1, -3);
      at(slate, 2, -2);
      at(silver, 1, -2);
    } else {
      for (let n = -1; n <= 3; n++) at("#d7ac72", n, height - 4);
    }
  }

  return { startAction, actionAt, heldWeapon };
}
