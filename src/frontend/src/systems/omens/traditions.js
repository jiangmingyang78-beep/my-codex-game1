import omenReadings from "../../data/omenReadings.json" with { type: "json" };
import rules from "../../data/omenRules.json" with { type: "json" };

export { omenReadings };

export const traditions = Object.keys(rules.traditionPerks);
const byTradition = Object.fromEntries(traditions.map((key) => [key, []]));
export const traditionOf = (reading) => reading.tradition ?? "cn";
for (const reading of omenReadings)
  byTradition[traditionOf(reading)].push(reading);

const legacyByDomain = Object.fromEntries(
  Object.keys(rules.domains).map((domain) => [
    domain,
    byTradition.cn.filter((reading) => reading.domain === domain),
  ]),
);
const progressByRecords = new WeakMap();
const blank = { cn: 0, in: 0, jp: 0 };

export const traditionTotal = (tradition) => byTradition[tradition].length;

export function traditionProgress(records) {
  if (!records) return blank;
  let progress = progressByRecords.get(records);
  if (!progress) {
    progress = { ...blank };
    for (const tradition of traditions) {
      for (const { id } of byTradition[tradition]) {
        if (records[id]?.length) progress[tradition]++;
      }
    }
    progressByRecords.set(records, progress);
  }
  return progress;
}

function traditionComplete(records, tradition) {
  return traditionProgress(records)[tradition] === traditionTotal(tradition);
}

export function domainMastered(records, domain) {
  return legacyByDomain[domain].every(({ id }) => records[id]?.length);
}

export function resolveGain(journal) {
  const firstWarning = !journal.ledger.traditionResolve;
  const bonus = firstWarning && traditionComplete(journal.records, "cn");
  return 1 + (bonus ? rules.traditionPerks.cn.dailyResolve : 0);
}

export function awardResolve(journal) {
  const gain = resolveGain(journal);
  if (gain > 1) journal.ledger.traditionResolve = true;
  journal.focus += gain;
  return gain;
}

export function omenHearthMultiplier(omens) {
  return traditionComplete(omens?.records, "in")
    ? rules.traditionPerks.in.hearthFuelMultiplier
    : 1;
}

export function altarOfferingInterval(omens) {
  return traditionComplete(omens?.records, "in")
    ? rules.traditionPerks.in.freeAltarBatchEvery
    : undefined;
}

export function omenTravelMultiplier(omens, night, fog, snow) {
  const { fogThreshold, travelMultiplier } = rules.traditionPerks.jp;
  return (night || fog >= fogThreshold || snow > 0) &&
    traditionComplete(omens?.records, "jp")
    ? travelMultiplier
    : 1;
}
