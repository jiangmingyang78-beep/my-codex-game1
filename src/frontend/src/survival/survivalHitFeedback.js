const strikeKinds = ["", "strike", "finisher", "boss"];

// Resolve only presentation here. The attack chooses the first strongest result.
export function createStrikeFeedback({ getState, sound, impact, setMessage }) {
  return function strikeFeedback(result, dx, dy) {
    const { player } = getState();
    if (result.power === 0) {
      sound("block", (result.x - player.x) / 48);
      setMessage(
        "Shields are blocking the front. Go around the back, or wait until it hits the back.",
      );
      return;
    }
    const kind = strikeKinds[result.power];
    impact(kind, result.x, result.y, dx, dy);
    sound(kind === "strike" ? "hit" : kind, (result.x - player.x) / 48);
  };
}

// Hurt and harvest play their cue before the impact, unlike successful strikes.
export function createHurtFeedback(deps) {
  const { sound } = deps;
  return function hurtFeedback(player, dx, dy) {
    deps.setFlash(0.27);
    deps.renderHud();
    sound("hurt");
    deps.impact("hurt", player.x, player.y, dx, dy);
  };
}

export function createHarvestFeedback({ rockArt, sparks, sound, impact }) {
  return function harvestFeedback(at, type, material, completed) {
    const chips = material
      ? rockArt.chipColor(completed ? material : "stone")
      : "#d4a776";
    sparks(
      at.x,
      at.y - 2,
      chips,
      completed ? 15 : 8,
      material ? "stone" : "wood",
    );
    const cue =
      type === 0
        ? "wood"
        : completed && material === "copper"
          ? "copperBreak"
          : "stone";
    sound(cue);
    impact("strike", at.x, at.y, 0, 0);
  };
}
