export const saveRetryHelp =
  "This change is only in the current tab. Check browser storage permissions or free up space, then save again before leaving.";

export function withSaveWarning(message, saved) {
  return saved === false ? [message, saveRetryHelp].join(" ") : message;
}
