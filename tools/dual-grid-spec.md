# Dual grid v1 export proposal

For binary terrain boundaries, evaluate replacing a 47-tile blob atlas with
16 marching-squares tiles. Keep simulation, collisions and saves on the original
grid. Multi-terrain junctions and hand-authored details need separate review.
Use [autotiler](https://github.com/itsjavi/autotiler) as an MIT offline reference.
Remap its exported corners to this contract by appearance before consumption.

Export UTF-8 JSON plus a lossless transparent PNG in the same staging directory.

```json
{
  "version": 1,
  "image": "grass.png",
  "tileSize": 16,
  "columns": 4,
  "corners": ["NW", "NE", "SE", "SW"],
  "indices": [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],
  "outside": 0,
  "diagonals": "separate"
}
```

Require an even positive integer size S and a 4S × 4S image without gaps,
rotation, trim or extrusion. Require all fixed fields above, a local PNG basename
and indices mapping mask to row-major tile index as a permutation of 0..15.
Use nearest sampling. Reject missing masks. Mask 0 is transparent, 15 full,
1 covers NW only. For 5 and 10 keep the two foreground corners disconnected.

For a W × H binary cell map with top-left origin and Y down, draw all vertices
x=0..W and y=0..H inclusive. Sample outside the world as zero. Across chunk
edges fetch real neighbor cells from a one-cell halo and render each vertex once.

```ts
function tile(x: number, y: number, s: number, indices: number[],
              read: (x: number, y: number) => 0 | 1) {
  const mask = read(x-1,y-1) | (read(x,y-1) << 1)
    | (read(x,y) << 2) | (read(x-1,y) << 3)
  const i = indices[mask]
  return { sx: i%4*s, sy: Math.floor(i/4)*s, dx: x*s-s/2, dy: y*s-s/2 }
}
```

Clip to world bounds. A changed cell invalidates its four vertices.
Verify a single filled cell produces masks 4, 8, 2, 1 in scan order.
Preview all masks, islands, holes, checkerboards and chunk seams before
any migration. Preserve the old atlas and switch back on visual regressions.
