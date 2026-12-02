# GwizTiles snow-to-grass sample

Artwork by David Gwizdala, **GwizTiles**, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source [GwizTiles at 258b2c9](https://github.com/gwizdala/GwizTiles/tree/258b2c92d782fe1e57f52b68a7e8fa6dec04be03).

The 224 × 128 PNG composites several original GwizTiles sprites in a 7 × 4 grid of native 32 × 32 cells. The tiles' source pixels were layered without resampling or palette edits. Grass and snow use their respective base tiles. Snow overlaps grass using the bottom and right borders plus `spr_snow_outer_br.png` at zero-based cell (1, 1) and `spr_snow_inner_br.png` at (3, 1). The shape reads at native size. The high-saturation green and 32-pixel cell weight give it a different look from Emberwood's 16-pixel terrain. This texture study stays in the map tools.
