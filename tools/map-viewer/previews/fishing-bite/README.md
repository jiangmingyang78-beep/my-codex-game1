# Survival ice-fishing bite art

The editable `ice-fishing-bite.pixel.json` recipe draws six original 20 × 12 frames. Pixelbolt's fluid splash example provided inspiration for the small rebound and the spreading ring. This project's compact authored layers keep the effect readable at the pond's native scale.

To reproduce the frames, run `node bin/pixelbolt.js render /absolute/path/to/ice-fishing-bite.pixel.json --out <dir>` in [Pixelbolt](https://github.com/skulitom/Pixelbolt/tree/b7d703e46d3f069a3e5ee377afb710b34e7b24c6). Place bite-0 through bite-5 side by side for a 120 × 12 PNG. Each frame lasts 45 ms. The origin is (10, 8). The asset is rendered at the existing bite-event coordinates.
