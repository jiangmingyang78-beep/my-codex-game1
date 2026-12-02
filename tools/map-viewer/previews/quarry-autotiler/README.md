# Survival quarry autotile study

- `quarry-template.png` is an 80 × 48, 5 × 3 template made from Emberwood's own quarry wall and floor material. The first 3 × 3 group represents wall edges, outer corners and fill. The right 2 × 2 group defines the edge cutouts for the four inner corners. Transparent pixels above the floor reveal the underlying quarry ground.
- `quarry-47.png` is the 192 × 64 transparent output from [Autotiler v2.0.1](https://github.com/itsjavi/autotiler/releases/tag/v2.0.1). Use the **Autotiler 13-tile (5×3)** input, tile size **16 px**, and **Godot 3×3 minimal (12×4)** layout when reproducing its PNG export. The generation step ran offline with the upstream generator and produced 47 neighborhood masks.
- `quarry-turn.png` previews seven of those masks at native scale over the original quarry floor with modeled torch warmth. In the mock-up, the corners join without seams. This sample stays in the map tools and adds no runtime asset or generator.

The wall and floor are based on Emberwood's [quarry entrance prototype](../quarry-entrance/quarry-tiles.png). The upstream tool uses the MIT license. The exported terrain uses Emberwood art.
