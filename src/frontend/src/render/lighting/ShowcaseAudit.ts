import { catalogRows, groups } from "./ShowcaseCatalog";

export async function auditShowcase(
  active: () => boolean,
  report: (message: string) => void,
) {
  let ok = 0;
  let total = 0;
  let mythOk = 0;
  let mythTotal = 0;
  const bad: string[] = [];
  for (let group = 0; group < groups.length; group++) {
    const myth = groups[group] === "Mythology";
    for (const row of catalogRows(group)) {
      if (!active()) return;
      if (myth) mythTotal++;
      try {
        const pair = row.frame(0);
        if (
          !pair.image.width ||
          pair.image.width !== pair._n.width ||
          pair.image.height !== pair._n.height
        )
          throw new Error("Mismatched frame sizes");
        const bytes = pair.image
          .getContext("2d")!
          .getImageData(0, 0, pair.image.width, pair.image.height).data;
        const normal = pair._n
          .getContext("2d")!
          .getImageData(0, 0, pair._n.width, pair._n.height).data;
        let visible = false;
        for (let k = 3; k < bytes.length; k += 4) {
          if (bytes[k] !== normal[k]) throw new Error("Mismatched alpha");
          if (bytes[k]) visible = true;
        }
        if (!visible) throw new Error("Frame has no visible pixels");
        ok++;
        if (myth) mythOk++;
      } catch {
        bad.push(row.label);
      }
      total++;
      if (total % 12 === 0) {
        report(`Checking ${total}`);
        await new Promise(requestAnimationFrame);
      }
    }
  }
  if (active())
    report(
      `First-frame diffuse and normal pairs ${ok}/${total}, missing ${bad.length}${bad.length ? ` ${bad.join(", ")}` : ""} · Mythology ${mythOk}/${mythTotal}`,
    );
}
