/** Art Style Spec v1.0 palettes and hero sheet colors, in RGBA. */

export function hex(code, alpha = 255) {
  const clean = code.replace("#", "");
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
    alpha,
  ];
}

/** Lit base colors for the snowy environment, including the shared v1.0 outline. */
export const ENVIRONMENT_PALETTE = {
  night: hex("#0B0E17"),
  outline: hex("#141824"),
  shadow: hex("#232B3E"),
  midtone: hex("#3B4963"),
  highlight: hex("#6B7E9E"),
  snowShadow: hex("#A8B9D1"),
  snowHighlight: hex("#DCE7F5"),
};

/** Emissive torch flame ramp, from the outer edge to the flame core. */
export const TORCH_PALETTE = {
  outerFlame: hex("#4A1A14"),
  darkFlame: hex("#8F2D1E"),
  flame: hex("#D95B26"),
  brightFlame: hex("#F59E3D"),
  core: hex("#FFF0B3"),
};

/** Lit terrain base colors, with an emissive accent for glowing embers. */
export const TERRAIN_PALETTE = {
  snow: {
    base: ENVIRONMENT_PALETTE.snowShadow,
    highlight: ENVIRONMENT_PALETTE.snowHighlight,
  },
  meltwater: { base: hex("#1D3E5E"), highlight: hex("#3B7A9E") },
  thinIce: { base: hex("#5CA4C4"), highlight: hex("#B8F2FF") },
  scorchedEmber: { base: hex("#1C1718"), ember: hex("#FF5522") },
};

/** Emissive and warning colors rendered without nighttime darkening. */
export const SIGNAL_PALETTE = {
  attackWarning: hex("#FF2A4B"),
  parryFlash: hex("#FFE84D"),
  poisonEcology: hex("#4CE062"),
  interactionOutline: hex("#7CE8FF"),
};

/** Lit base colors for character accents, tools, and camp materials. */
export const MATERIAL_PALETTE = {
  parchment: hex("#C8A882"),
  woodLeather: hex("#7A543E"),
  crowTeal: hex("#2D5B62"),
  herbGreen: hex("#3A6E52"),
  clothCrimson: hex("#A63838"),
  coldIron: hex("#9AA6B8"),
};

export const O = ENVIRONMENT_PALETTE.outline;

/** Each drawer assigns its own body and FX pixels. */
export const PALETTES = {
  gale_smith: {
    O,
    apron: MATERIAL_PALETTE.clothCrimson,
    guard: MATERIAL_PALETTE.coldIron,
    scar: TORCH_PALETTE.outerFlame,
    hi: ENVIRONMENT_PALETTE.snowShadow,
    spark: ENVIRONMENT_PALETTE.snowHighlight,
  },
  suheng_herb: {
    O,
    robe: MATERIAL_PALETTE.herbGreen,
    fur: MATERIAL_PALETTE.parchment,
    basket: MATERIAL_PALETTE.woodLeather,
    herb: MATERIAL_PALETTE.herbGreen,
    spark: SIGNAL_PALETTE.poisonEcology,
  },
  corvus_hunt: {
    O,
    suit: MATERIAL_PALETTE.crowTeal,
    trim: ENVIRONMENT_PALETTE.highlight,
    blade: MATERIAL_PALETTE.coldIron,
    spark: ENVIRONMENT_PALETTE.snowHighlight,
  },
  alvin_scribe: {
    O,
    coat: MATERIAL_PALETTE.parchment,
    case: MATERIAL_PALETTE.woodLeather,
    gold: TORCH_PALETTE.brightFlame,
    vial: TERRAIN_PALETTE.thinIce.base,
    spark: SIGNAL_PALETTE.interactionOutline,
    glow: hex("#7ce8ff", 110),
  },
};

export const HERO_SPECS = [
  { id: "lin_tinder", file: "lin_tinder.png", height: 19 },
  { id: "gale_smith", file: "gale_smith.png", height: 20 },
  { id: "suheng_herb", file: "suheng_herb.png", height: 18 },
  { id: "corvus_hunt", file: "corvus_hunt.png", height: 19 },
  { id: "alvin_scribe", file: "alvin_scribe.png", height: 18 },
];
