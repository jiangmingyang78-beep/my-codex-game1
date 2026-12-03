import { debit, journal, record } from "./almanac.js";
import { bearing, fieldHint, gap, windows } from "./field.js";

export const activeSite = (j) =>
  j.sites?.find((s) => !j.discoveries.includes(s.id)) ?? j.sites?.at(-1);
export function readTrail(s, d, p) {
  const j = journal(s);
  const f = j.facilities[d];
  const site = activeSite(j);
  if (!site || !f || gap(p, f) > 2)
    return "Read a built instrument at its stand.";
  j.field[site.id] ??= { tracks: {}, verified: false };
  const field = j.field[site.id];
  field.tracks[d] ??= { samples: [] };
  record(s, d, p);
  return fieldHint(d, f.level, p, site);
}
export function measure(s, d, p, time) {
  const j = journal(s);
  const site = activeSite(j);
  const f = j.facilities[d];
  const track = j.field[site?.id]?.tracks[d];
  if (!track) return "Read the instrument at camp before sampling.";
  const dist = gap(p, site);
  const hint = fieldHint(d, f.level, p, site);
  if (d === "Celestial" && (time.night || time.window !== site.window))
    return `Wait for ${windows[site.window]}.`;
  if (d === "Starlight" && !time.night)
    return "Compare reflections after nightfall.";
  if (track.samples.some((q) => gap(q, p) < 2))
    return `Move two or more paces for an independent reading. ${hint}`;
  track.samples.push({ ...p, day: j.day });
  const star = j.synergies.includes("StarVein")
    ? time.night
      ? ` Real seam: ${site.rune} reflected points.`
      : ` Seek the ${site.terrain}.`
    : "";
  if (dist < 6 && d === "Starlight")
    return `${gap(p, site) <= gap(p, site.decoy) ? site.rune : (site.rune % 3) + 1} points in the field reflection. ${hint}${star}`;
  return `${hint} · sample ${track.samples.length}${star}`;
}
export function verify(s, d, p, time) {
  const j = journal(s);
  const site = activeSite(j);
  const field = j.field[site?.id];
  const track = field?.tracks[d];
  if (!track) return "First read the instrument, then sample the field.";
  if (field.verified)
    return "Already excavated. Inspect the slab or return to camp.";
  const need =
    Object.values(field.tracks).filter((t) => t.samples.length).length >= 2
      ? 1
      : d === "LeyLine"
        ? 3
        : d === "CloudQi"
          ? 2
          : 1;
  if (track.samples.length < need)
    return `Independent readings needed: ${need}.`;
  if (
    (d === "Celestial" && (time.night || time.window !== site.window)) ||
    (d === "Starlight" && !time.night)
  )
    return "The evidence is not visible at this hour.";
  if (d === "Starlight" && track.aligned !== site.rune)
    return "Compare the reflected points with the camp ring and align it here.";
  if (gap(p, site) > 1.5)
    return gap(p, site.decoy) <= 1.5
      ? "False seam. Compare the readings."
      : "No carved seam underfoot.";
  field.verified = true;
  field.foundDay = j.day;
  j.pieces.head ??= { day: j.day, site: site.id };
  record(s, d, p);
  return "Copper dragon head uncovered. Take a rubbing here, then return to the hearth.";
}
export function relic(s, action, p, camp) {
  const j = journal(s);
  const site = activeSite(j);
  const field = j.field[site?.id];
  const near = gap(p, camp) <= 4;
  if (
    action === "gather" &&
    site &&
    gap(p, site) <= 2 &&
    j.looseStoneDay === j.day &&
    !j.ledger.stoneTaken
  ) {
    j.ledger.stoneTaken = true;
    s.stock.stone += 1;
    return "Loose quarry stone collected.";
  }
  if (action === "gather")
    return "Check the outer survey scar on a favorable earth day.";
  if (action === "rub" && field?.verified && gap(p, site) <= 1.5) {
    j.pieces.scale ??= { day: j.day, site: site.id };
    if (!j.discoveries.includes(site.id)) j.discoveries.push(site.id);
    return "Eight-way scale rubbed; this scar is in the journal.";
  }
  if (
    action === "cast" &&
    near &&
    j.pieces.head &&
    !j.pieces.pan &&
    debit(s, { stone: 2, coal: 1 })
  ) {
    j.pieces.pan = { day: j.day, site: "hearth" };
    return "The cast collecting pan rings true.";
  }
  if (action === "display" && near && j.pieces.head) {
    j.display = { ...p };
    j.restored = Object.keys(j.pieces).length === 3;
    return Object.keys(j.pieces).length === 3
      ? "Eight-Dragon Listening Disc restored and placed."
      : "Copper head placed on a camp plinth.";
  }
  if (action === "inspect" && j.display && gap(p, j.display) < 2)
    return `Listening Disc · ${j.discoveries.length} lit heads. ${j.discoveries.join(", ")}`;
  return "Rub the excavated slab in the field. At camp, cast with 2 stone + 1 coal or exhibit the head.";
}
