import beacon from "../../data/landmarks/lighthouse.json";

const layers = ["observatory", "fireWatch"] as const;
export type Inscription = (typeof layers)[number];

export function lighthouse(
  flags: { readonly lighthouse: boolean },
  records: readonly Inscription[],
  cover = 50,
) {
  if (!flags.lighthouse) return null;

  // Union is max over each layer's presence. Never rank one era above another.
  const inscriptions = layers.filter((layer) => records.includes(layer));
  const light = cover < 50 ? "dimmed" : "steady";
  return {
    beaconId: beacon.beaconId,
    mode: beacon.mode,
    title: { ...beacon.title },
    inscriptions,
    marks: inscriptions.map((layer) => ({ ...beacon[layer] })),
    foundation: { ...beacon.foundation },
    bothLayers:
      inscriptions.length === layers.length ? { ...beacon.bothLayers } : null,
    light,
    lightDescription: { ...beacon[light] },
  } as const;
}
