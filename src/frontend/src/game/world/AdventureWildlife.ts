import type { RunState, Systems } from "@/core";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import type { TextureGenerator } from "../textures/registerTextures";
import { createAldercrestGrouse } from "./AldercrestGrouse";
import { createAmberbankWagtail } from "./AmberbankWagtail";
import { createAmberfanHoopoe } from "./AmberfanHoopoe";
import { createAmberlineNewt } from "./AmberlineNewt";
import { createAmberveilLacewing } from "./AmberveilLacewing";
import { createAshcapJay } from "./AshcapJay";
import { createAshneedleTwigMimic } from "./AshneedleTwigMimic";
import { createAshstripeBadger } from "./AshstripeBadger";
import { createBlueglassIceWorm } from "./BlueglassIceWorm";
import { createBlushtrailLongtail } from "./BlushtrailLongtail";
import { createBoglaceLaceBug } from "./BoglaceLaceBug";
import { createBrassclawPseudoscorpion } from "./BrassclawPseudoscorpion";
import { createCairncollarThrush } from "./CairncollarThrush";
import { createChalkveilLichenMoth } from "./ChalkveilLichenMoth";
import { createCinderbrowWren } from "./CinderbrowWren";
import { createCindercoilCentipede } from "./CindercoilCentipede";
import { createCinderglassRockDove } from "./CinderglassRockDove";
import { createCinderseamEarwig } from "./CinderseamEarwig";
import { createCoalstripeCarpenterAnt } from "./CoalstripeCarpenterAnt";
import { createCoppercapKinglet } from "./CoppercapKinglet";
import { createEmbercrestCrossbill } from "./EmbercrestCrossbillView";
import {
  createFrostbarkNuthatch,
  createFrostquillPorcupine,
} from "./FrostbarkNuthatch";
import { createFrostbristleBoar } from "./FrostbristleBoar";
import { createFrostveinLeafhopper } from "./FrostveinLeafhopper";
import { createGalestripeShrike } from "./GalestripeShrike";
import { createIronpurlWeta } from "./IronpurlWeta";
import { createMarshglassSnail } from "./MarshglassSnailView";
import { createMilldustSilverfish } from "./MilldustSilverfish";
import { createOchrecrestLark } from "./OchrecrestLark";
import { createPearlthroatDipper } from "./PearlthroatDipper";
import { createPeatcrestSnipe } from "./PeatcrestSnipe";
import { createPinecacheNutcracker } from "./PinecacheNutcrackerView";
import { createPineglassWaterStrider } from "./PineglassWaterStrider";
import { createPinemaskBadger } from "./PinemaskBadger";
import { createReedbankMuskrat } from "./ReedbankMuskrat";
import { createRimecollarJackdaw } from "./RimecollarJackdaw";
import { createRimecrestKestrel } from "./RimecrestKestrel";
import { createRimfinSculpin } from "./RimfinSculpin";
import { createRosepineGrosbeak } from "./RosepineGrosbeak";
import { createRosewhiskerSnowMole } from "./RosewhiskerSnowMole";
import { createRuskbankMink } from "./RuskbankMink";
import { createRussetbandWoollyBear } from "./RussetbandWoollyBear";
import { createRustcrestMerganser } from "./RustcrestMerganser";
import { createSableScorpionfly } from "./SableScorpionfly";
import { createSiltcurlScud } from "./SiltcurlScud";
import { createSilveroarBoatman } from "./SilveroarBoatman";
import { createSilverseamLonghorn } from "./SilverseamLonghorn";
import { createSlatebackIceCrawler } from "./SlatebackIceCrawler";
import { createSlatecaseCaddisfly } from "./SlatecaseCaddisfly";
import { createSlatecrestSandpiper } from "./SlatecrestSandpiper";
import { createSlateglintSnowfinch } from "./SlateglintSnowfinch";
import { createSlatehornChamois } from "./SlatehornChamois";
import { createSnowbellCranefly } from "./SnowbellCranefly";
import { createSootgoldSalamander } from "./SootgoldSalamander";
import { createSootlaceWinterGnat } from "./SootlaceWinterGnat";
import { createSootstripeShrewView } from "./SootstripeShrewView";
import { createSpecklefinBurbot } from "./SpecklefinBurbot";
import { createTawnybankLemming } from "./TawnybankLemming";
import { createTincrestSturgeon } from "./TincrestSturgeon";
import { createVioletfinGrayling } from "./VioletfinGrayling";
import { createWillowbackMoose } from "./WillowbackMoose";
import { createEmbertailMidge } from "./WinterRelayMidgeView";
import { createAmbercrestWaxwing } from "./ambercrestWaxwing";
import { createBarkstripeChipmunk } from "./barkstripeChipmunk";
import { createCopperbarkPillbug } from "./copperbarkPillbug";
import { createCopperthroatAccentor } from "./copperthroatAccentor";
import { createCranberryRedpoll } from "./cranberryRedpoll";
import { createDuskstepReindeer } from "./duskstepReindeer";
import { createEmberwingWallcreeper } from "./emberwingWallcreeper";
import { createRimebackWolverine } from "./rimebackWolverine";
import { createRimefaceOwl } from "./rimefaceOwl";
import { createRimewireStonefly } from "./rimewireStonefly";
import { createSilverboughGlider } from "./silverboughGlider";
import { createSilverlegSnowFly } from "./silverlegSnowFly";
import { createSlatebackTreecreeper } from "./slatebackTreecreeper";
import { createSnowSpringtails } from "./snowSpringtails";
import { createSnowmantleGoshawk } from "./snowmantleGoshawk";
import { createSootscaleSkink } from "./sootscaleSkink";

export function createAdventureWildlife(
  scene: Phaser.Scene,
  world: World,
  balance: Systems["data"]["balance"],
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const views = [
    createFrostbarkNuthatch(scene, world, gen, reducedMotion),
    createFrostquillPorcupine(scene, world, gen, reducedMotion),
    createEmbercrestCrossbill(scene, world, gen, reducedMotion),
    createMarshglassSnail(scene, world, gen, reducedMotion),
    createSootstripeShrewView(scene, world, gen, reducedMotion),
    createEmbertailMidge(scene, world, gen, reducedMotion),
    createMilldustSilverfish(scene, world, gen, reducedMotion),
    createEmberwingWallcreeper(scene, world, gen),
    createSlatehornChamois(scene, world, gen, reducedMotion),
    createCairncollarThrush(scene, world, gen, reducedMotion),
    createReedbankMuskrat(scene, world, gen, reducedMotion),
    createCinderbrowWren(scene, world, gen),
    createCopperbarkPillbug(scene, world, gen),
    createRimewireStonefly(scene, world, gen),
    createAmbercrestWaxwing(scene, world, gen),
    createBarkstripeChipmunk(scene, world, gen),
    createSnowmantleGoshawk(scene, world, gen),
    createSnowSpringtails(scene, world, gen),
    createRimefaceOwl(scene, world, gen),
    createCranberryRedpoll(scene, world, gen),
    createSilverlegSnowFly(scene, world, gen),
    createDuskstepReindeer(scene, world, balance, gen),
    createRimebackWolverine(scene, world, gen),
    createCopperthroatAccentor(scene, world, gen),
    createSilverboughGlider(scene, world, gen),
    createSlatebackTreecreeper(scene, world, gen),
    createSableScorpionfly(scene, world, gen),
    createAshcapJay(scene, world, gen),
    createRuskbankMink(scene, world, gen),
    createRustcrestMerganser(scene, world, gen),
    createSpecklefinBurbot(scene, world, gen),
    createTincrestSturgeon(scene, world, gen),
    createAldercrestGrouse(scene, world, gen),
    createTawnybankLemming(scene, world, gen),
    createSlateglintSnowfinch(scene, world, gen),
    createSootscaleSkink(scene, world, gen),
    createAshneedleTwigMimic(scene, world, gen),
    createSootgoldSalamander(scene, world, gen),
    createSootlaceWinterGnat(scene, world, gen),
    createSnowbellCranefly(scene, world, gen, reducedMotion),
    createPinemaskBadger(scene, world, gen),
    createGalestripeShrike(scene, world, gen),
    createIronpurlWeta(scene, world, gen),
    createFrostbristleBoar(scene, world, gen),
    createFrostveinLeafhopper(scene, world, gen, reducedMotion),
    createPeatcrestSnipe(scene, world, gen),
    createSlatecrestSandpiper(scene, world, gen, reducedMotion),
    createOchrecrestLark(scene, world, gen),
    createCoppercapKinglet(scene, world, gen),
    createRimecrestKestrel(scene, world, gen),
    createRimecollarJackdaw(scene, world, gen),
    createSilveroarBoatman(scene, world, gen),
    createSiltcurlScud(scene, world, gen),
    createSlatecaseCaddisfly(scene, world, gen),
    createSlatebackIceCrawler(scene, world, gen),
    createAshstripeBadger(scene, world, gen),
    createPinecacheNutcracker(scene, world, gen),
    createBlueglassIceWorm(scene, world, gen),
    createPearlthroatDipper(scene, world, gen),
    createAmberveilLacewing(scene, world, gen),
    createAmberfanHoopoe(scene, world, gen),
    createAmberlineNewt(scene, world, gen, reducedMotion),
    createVioletfinGrayling(scene, world, gen),
    createRimfinSculpin(scene, world, gen, reducedMotion),
    createRosepineGrosbeak(scene, world, gen),
    createRosewhiskerSnowMole(scene, world, gen),
    createCinderglassRockDove(scene, world, gen),
    createCinderseamEarwig(scene, world, gen),
    createWillowbackMoose(scene, world, gen),
    createBlushtrailLongtail(scene, world, gen),
    createRussetbandWoollyBear(scene, world, gen),
    createCoalstripeCarpenterAnt(scene, world, gen),
    createBrassclawPseudoscorpion(scene, world, gen),
    createPineglassWaterStrider(scene, world, gen),
    createChalkveilLichenMoth(scene, world, gen),
    createBoglaceLaceBug(scene, world, gen, reducedMotion),
    createAmberbankWagtail(scene, world, gen, reducedMotion),
    createSilverseamLonghorn(scene, world, gen),
    createCindercoilCentipede(scene, world, gen),
  ];
  return {
    sync(state: RunState) {
      for (const view of views) view?.sync(state);
    },
    destroy() {
      for (const view of views) view?.destroy();
    },
  };
}
