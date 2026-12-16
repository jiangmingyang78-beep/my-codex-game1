const fishingPhaseLabels = {
  idle: "Cast line",
  waiting: "Waiting for a bite…",
  bite: "Reel in!",
};

export function updateFishingButton(
  button,
  phase,
  busy,
  hasKeyboard,
  previous,
) {
  const shortcut = !busy && phase !== "waiting" && hasKeyboard;
  if (
    button.dataset.phase === phase &&
    button.disabled === busy &&
    shortcut === previous
  )
    return shortcut;
  if (button.disabled !== busy) button.disabled = busy;
  if (button.dataset.phase !== phase) button.dataset.phase = phase;
  const label = busy
    ? "Finish crafting before fishing"
    : fishingPhaseLabels[phase];
  if (shortcut !== previous) {
    if (shortcut) button.setAttribute("aria-keyshortcuts", "E");
    else button.removeAttribute("aria-keyshortcuts");
  }
  button.textContent = shortcut ? `E · ${label}` : label;
  return shortcut;
}
