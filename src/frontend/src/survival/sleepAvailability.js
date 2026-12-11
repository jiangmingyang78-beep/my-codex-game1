export function sleepBlocker(survival, dailyClock, dayTime) {
  if (dayTime < dailyClock.nightStart) {
    const seconds = Math.ceil(dailyClock.nightStart - dayTime);
    return `You can sleep when night begins in ${seconds} s.`;
  }
  if (
    !survival.peacefulNight &&
    survival.raid.day === dailyClock.day &&
    ["waiting", "active"].includes(survival.raid.stage)
  ) {
    return survival.raid.stage === "active"
      ? "Raid in progress. Defeat the raiders before sleeping."
      : "A raid is due tonight. Wait until it ends before sleeping.";
  }
  return null;
}
