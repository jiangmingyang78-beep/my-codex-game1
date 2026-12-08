/** Intern parent paths once per tag. Prefix queries only read the count index. */
const parentsByTag = new Map<string, readonly string[]>();

function lineage(tag: string): readonly string[] {
  let parents = parentsByTag.get(tag);
  if (!parents) {
    const paths = [tag];
    for (
      let dot = tag.lastIndexOf(".");
      dot > 0;
      dot = tag.lastIndexOf(".", dot - 1)
    )
      paths.push(tag.slice(0, dot));
    parents = paths;
    parentsByTag.set(tag, parents);
  }
  return parents;
}

export class GameplayTags {
  private readonly exact = new Set<string>();
  private readonly counts = new Map<string, number>();

  has(tag: string): boolean {
    return this.counts.has(tag);
  }

  set(tag: string, active: boolean): void {
    if (this.exact.has(tag) === active) return;
    if (active) this.exact.add(tag);
    else this.exact.delete(tag);
    for (const parent of lineage(tag)) {
      const count = (this.counts.get(parent) ?? 0) + (active ? 1 : -1);
      if (count) this.counts.set(parent, count);
      else this.counts.delete(parent);
    }
  }
}
