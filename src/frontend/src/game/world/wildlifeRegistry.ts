import type { RunState, Systems } from "@/core";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import type { TextureGenerator } from "../textures/registerTextures";

// Creation order also breaks ties between sprites at equal depth.
// A module may provide multiple species, so key by named export, not filename.
const order = [
  ["createFrostbarkNuthatch", "motion"],
  ["createFrostquillPorcupine", "motion"],
  ["createEmbercrestCrossbill", "motion"],
  ["createMarshglassSnail", "motion"],
  ["createSootstripeShrewView", "motion"],
  ["createEmbertailMidge", "motion"],
  ["createMilldustSilverfish", "motion"],
  ["createEmberwingWallcreeper", "standard"],
  ["createSlatehornChamois", "motion"],
  ["createCairncollarThrush", "motion"],
  ["createReedbankMuskrat", "motion"],
  ["createCinderbrowWren", "standard"],
  ["createCopperbarkPillbug", "standard"],
  ["createRimewireStonefly", "standard"],
  ["createAmbercrestWaxwing", "standard"],
  ["createBarkstripeChipmunk", "standard"],
  ["createSnowmantleGoshawk", "standard"],
  ["createSnowSpringtails", "standard"],
  ["createRimefaceOwl", "standard"],
  ["createCranberryRedpoll", "standard"],
  ["createSilverlegSnowFly", "standard"],
  ["createDuskstepReindeer", "balanced"],
  ["createRimebackWolverine", "standard"],
  ["createCopperthroatAccentor", "standard"],
  ["createSilverboughGlider", "standard"],
  ["createSlatebackTreecreeper", "standard"],
  ["createSableScorpionfly", "standard"],
  ["createAshcapJay", "standard"],
  ["createRuskbankMink", "standard"],
  ["createRustcrestMerganser", "standard"],
  ["createSpecklefinBurbot", "standard"],
  ["createTincrestSturgeon", "standard"],
  ["createAldercrestGrouse", "standard"],
  ["createTawnybankLemming", "standard"],
  ["createSlateglintSnowfinch", "standard"],
  ["createSootscaleSkink", "standard"],
  ["createAshneedleTwigMimic", "standard"],
  ["createSootgoldSalamander", "standard"],
  ["createSootlaceWinterGnat", "standard"],
  ["createSnowbellCranefly", "motion"],
  ["createPinemaskBadger", "standard"],
  ["createGalestripeShrike", "standard"],
  ["createIronpurlWeta", "standard"],
  ["createFrostbristleBoar", "standard"],
  ["createFrostveinLeafhopper", "motion"],
  ["createPeatcrestSnipe", "standard"],
  ["createSlatecrestSandpiper", "motion"],
  ["createOchrecrestLark", "standard"],
  ["createCoppercapKinglet", "standard"],
  ["createRimecrestKestrel", "standard"],
  ["createRimecollarJackdaw", "standard"],
  ["createSilveroarBoatman", "standard"],
  ["createSiltcurlScud", "standard"],
  ["createSlatecaseCaddisfly", "standard"],
  ["createSlatebackIceCrawler", "standard"],
  ["createAshstripeBadger", "standard"],
  ["createPinecacheNutcracker", "standard"],
  ["createBlueglassIceWorm", "standard"],
  ["createPearlthroatDipper", "standard"],
  ["createAmberveilLacewing", "standard"],
  ["createAmberfanHoopoe", "standard"],
  ["createAmberlineNewt", "motion"],
  ["createVioletfinGrayling", "standard"],
  ["createRimfinSculpin", "motion"],
  ["createRosepineGrosbeak", "standard"],
  ["createRosewhiskerSnowMole", "standard"],
  ["createCinderglassRockDove", "standard"],
  ["createCinderseamEarwig", "standard"],
  ["createWillowbackMoose", "standard"],
  ["createBlushtrailLongtail", "standard"],
  ["createRussetbandWoollyBear", "standard"],
  ["createCoalstripeCarpenterAnt", "standard"],
  ["createBrassclawPseudoscorpion", "standard"],
  ["createPineglassWaterStrider", "standard"],
  ["createChalkveilLichenMoth", "standard"],
  ["createBoglaceLaceBug", "motion"],
  ["createAmberbankWagtail", "motion"],
  ["createSilverseamLonghorn", "standard"],
  ["createCindercoilCentipede", "standard"],
] as const;

type View = { sync(state: RunState): void; destroy(): void } | null;
type Balance = Systems["data"]["balance"];
type Args = {
  standard: [TextureGenerator];
  motion: [TextureGenerator, boolean];
  balanced: [Balance, TextureGenerator];
};
type Factories = {
  [Entry in (typeof order)[number] as Entry[0]]: (
    scene: Phaser.Scene,
    world: World,
    ...args: Args[Entry[1]]
  ) => View;
};

export function wildlifeRegistry(modules: Record<string, Partial<Factories>>) {
  const factories: Factories = Object.assign({}, ...Object.values(modules));
  return order.map(([id, kind]) => ({
    id,
    create(
      scene: Phaser.Scene,
      world: World,
      balance: Balance,
      gen: TextureGenerator,
      reducedMotion: boolean,
    ) {
      switch (kind) {
        case "motion":
          return factories[id](scene, world, gen, reducedMotion);
        case "balanced":
          return factories[id](scene, world, balance, gen);
        case "standard":
          return factories[id](scene, world, gen);
      }
    },
  }));
}
