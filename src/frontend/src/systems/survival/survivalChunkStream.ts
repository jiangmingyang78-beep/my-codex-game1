import {
  CHUNK_RADIUS,
  CHUNK_SIZE,
  WORLD_MAX,
  WORLD_MIN,
} from "./survivalBiomes";

type ChunkPosition = { x: number; y: number };
const preloadRadius = CHUNK_RADIUS + 1;
const retainRadius = preloadRadius + 1;
const capacity = 64;
const minChunk = Math.floor(WORLD_MIN / CHUNK_SIZE);
const maxChunk = Math.ceil(WORLD_MAX / CHUNK_SIZE) - 1;
const keyOf = (x: number, y: number) => `${x},${y}`;
const near = (chunk: ChunkPosition, center: ChunkPosition, radius: number) =>
  Math.abs(chunk.x - center.x) <= radius &&
  Math.abs(chunk.y - center.y) <= radius;

export function createSurvivalChunkStream<Chunk extends ChunkPosition>(
  generate: (x: number, y: number) => Chunk,
) {
  const resident = new Map<string, Chunk>();
  let center: ChunkPosition | undefined;
  let headingX = 0;
  let headingY = 0;
  let queue: ChunkPosition[] = [];
  let next = 0;
  let revision = 0;
  let lastKey = "";
  let lastX: number;
  let lastY: number;
  let lastChunk: Chunk | undefined;

  function peekChunk(x: number, y: number) {
    return resident.get(keyOf(x, y));
  }

  function evict(key: string) {
    resident.delete(key);
    if (key === lastKey) lastChunk = undefined;
  }

  function getChunk(x: number, y: number) {
    if (lastChunk && lastX === x && lastY === y) return lastChunk;
    const key = keyOf(x, y);
    const cached = resident.get(key);
    const chunk = cached ?? generate(x, y);
    // A demand read promotes this entry, including reads of a resident chunk.
    if (cached) resident.delete(key);
    resident.set(key, chunk);
    lastKey = key;
    lastX = x;
    lastY = y;
    lastChunk = chunk;
    if (!cached) {
      revision++;
      if (resident.size > capacity) {
        // Keep the local window intact. A distant query can still be answered.
        for (const [oldKey, old] of resident) {
          if (center && near(old, center, preloadRadius)) continue;
          evict(oldKey);
          break;
        }
      }
    }
    return chunk;
  }

  function prepare(x: number, y: number, dx: number, dy: number) {
    const moved = center?.x !== x || center.y !== y;
    if (!moved) {
      if (headingX === dx && headingY === dy) return;
      if (next >= queue.length) {
        headingX = dx;
        headingY = dy;
        return;
      }
    }
    const origin = { x, y };
    center = origin;
    headingX = dx;
    headingY = dy;
    if (moved) {
      for (const [key, chunk] of resident) {
        if (!near(chunk, origin, retainRadius)) {
          evict(key);
          revision++;
        }
      }
    }
    const candidates = [];
    for (
      let row = Math.max(minChunk, y - preloadRadius);
      row <= Math.min(maxChunk, y + preloadRadius);
      row++
    ) {
      for (
        let col = Math.max(minChunk, x - preloadRadius);
        col <= Math.min(maxChunk, x + preloadRadius);
        col++
      ) {
        if (peekChunk(col, row)) continue;
        const ox = col - x;
        const oy = row - y;
        candidates.push({
          x: col,
          y: row,
          range: Math.max(Math.abs(ox), Math.abs(oy)),
          ahead: ox * dx + oy * dy,
          distance: ox * ox + oy * oy,
        });
      }
    }
    candidates.sort(
      (a, b) =>
        a.range - b.range || b.ahead - a.ahead || a.distance - b.distance,
    );
    queue = candidates;
    next = 0;
  }

  function advanceChunkStream(
    tileX: number,
    tileY: number,
    dx: number,
    dy: number,
    now: () => number,
  ) {
    prepare(
      Math.floor(tileX / CHUNK_SIZE),
      Math.floor(tileY / CHUNK_SIZE),
      Math.sign(dx),
      Math.sign(dy),
    );
    if (next >= queue.length) return 0;
    const deadline = now() + 1.5;
    let generated = 0;
    while (next < queue.length && generated < 2) {
      const { x, y } = queue[next++];
      if (peekChunk(x, y)) continue;
      getChunk(x, y);
      generated++;
      if (now() >= deadline) break;
    }
    return generated;
  }

  return {
    getChunk,
    peekChunk,
    advanceChunkStream,
    chunkRevision: () => revision,
  };
}
