const preference = "emberwood-survival-mining-haptics";

export function bindMiningHaptics(checkbox, browser = globalThis) {
  const { navigator } = browser;
  let storageAvailable = true;
  try {
    checkbox.checked = browser.localStorage.getItem(preference) === "on";
  } catch {
    storageAvailable = false;
    checkbox.checked = false;
  }
  checkbox.disabled = typeof navigator?.vibrate !== "function";
  checkbox.addEventListener("change", () => {
    if (!storageAvailable) return;
    try {
      browser.localStorage.setItem(preference, checkbox.checked ? "on" : "off");
    } catch {
      // Retain the choice for this session when persistence becomes unavailable.
      storageAvailable = false;
    }
  });
  return () => {
    if (
      checkbox.checked &&
      !checkbox.disabled &&
      navigator.userActivation?.hasBeenActive !== false
    )
      navigator.vibrate(24);
  };
}
