import {
  CHUNK_SIZE,
  chunkCoordinate,
  chunkKey,
} from "@/core/dirtyChunkManager";

interface ViewStamp {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  revision: number;
  visible: number;
}

export class LightRevisions {
  revision = 0;
  private resetRevision = 0;
  private readonly versions = new Map<number | string, number>();
  private readonly views: ViewStamp[] = [];
  private next = 0;

  reset(): void {
    this.versions.clear();
    this.resetRevision = ++this.revision;
  }

  begin(): void {
    this.revision++;
    if (this.versions.size > 4096) this.reset();
  }

  mark(x: number, y: number): void {
    this.versions.set(
      chunkKey(chunkCoordinate(x), chunkCoordinate(y)),
      this.revision,
    );
  }

  visible(
    tileSize: number,
    x: number,
    y: number,
    width: number,
    height: number,
  ): number {
    if (
      !Number.isFinite(x + width) ||
      !Number.isFinite(y + height) ||
      width <= 0 ||
      height <= 0
    )
      return this.resetRevision;
    const span = tileSize * CHUNK_SIZE;
    const fromX = Math.floor(x / span);
    const fromY = Math.floor(y / span);
    const toX = Math.ceil((x + width) / span);
    const toY = Math.ceil((y + height) / span);
    for (let i = 0; i < this.views.length; i++) {
      const s = this.views[i];
      if (
        s.revision === this.revision &&
        s.fromX === fromX &&
        s.fromY === fromY &&
        s.toX === toX &&
        s.toY === toY
      ) {
        this.next = 1 - i;
        return s.visible;
      }
    }
    let visible = this.resetRevision;
    for (let cy = fromY; cy < toY; cy++) {
      for (let cx = fromX; cx < toX; cx++)
        visible = Math.max(visible, this.versions.get(chunkKey(cx, cy)) ?? 0);
    }
    const index = this.next;
    this.next = 1 - index;
    const s = this.views[index];
    if (s) {
      s.fromX = fromX;
      s.fromY = fromY;
      s.toX = toX;
      s.toY = toY;
      s.revision = this.revision;
      s.visible = visible;
    } else
      this.views[index] = {
        fromX,
        fromY,
        toX,
        toY,
        revision: this.revision,
        visible,
      };
    return visible;
  }
}
