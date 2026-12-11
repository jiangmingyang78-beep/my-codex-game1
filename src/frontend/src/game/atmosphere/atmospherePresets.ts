import atmospherePresetsData from "@/data/atmospherePresets.json";
import { RENDER_DEPTH } from "../renderDepth";

export interface FlamePalette {
  core: number;
  mid: number;
  ember: number;
}

const {
  flamePalette,
  nightTint,
  flicker,
  slash,
  dashGhost,
  footprints,
  vignette,
  director,
} = atmospherePresetsData;

export const ATMOSPHERE_PRESETS = {
  flamePalette,
  nightTint,
  flicker,
  slash: { ...slash, depth: RENDER_DEPTH.slash },
  dashGhost,
  footprints: { ...footprints, depth: RENDER_DEPTH.footprints },
  director,
  vignette: { ...vignette, depth: RENDER_DEPTH.vignette },
};
