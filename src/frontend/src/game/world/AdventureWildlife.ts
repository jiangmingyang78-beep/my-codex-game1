import type { RunState, Systems } from "@/core";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import type { TextureGenerator } from "../textures/registerTextures";
import { createAldercrestGrouse } from "./AldercrestGrouse";
import { createAshcapJay } from "./AshcapJay";
import { createAshstripeBadger } from "./AshstripeBadger";
import { createCinderbrowWren } from "./CinderbrowWren";
import { createCoppercapKinglet } from "./CoppercapKinglet";
import { createEmbercrestCrossbill } from "./EmbercrestCrossbillView";
import {
  createFrostbarkNuthatch,
  createFrostquillPorcupine,
} from "./FrostbarkNuthatch";
import { createGalestripeShrike } from "./GalestripeShrike";
import { createMarshglassSnail } from "./MarshglassSnailView";
import { createMilldustSilverfish } from "./MilldustSilverfish";
import { createOchrecrestLark } from "./OchrecrestLark";
import { createPeatcrestSnipe } from "./PeatcrestSnipe";
import { createPinecacheNutcracker } from "./PinecacheNutcrackerView";
import { createPinemaskBadger } from "./PinemaskBadger";
import { createReedbankMuskrat } from "./ReedbankMuskrat";
import { createRimecrestKestrel } from "./RimecrestKestrel";
import { createRuskbankMink } from "./RuskbankMink";
import { createSableScorpionfly } from "./SableScorpionfly";
import { createSilveroarBoatman } from "./SilveroarBoatman";
import { createSlatebackIceCrawler } from "./SlatebackIceCrawler";
import { createSlateglintSnowfinch } from "./SlateglintSnowfinch";
import { createSlatehornChamois } from "./SlatehornChamois";
import { createSootlaceWinterGnat } from "./SootlaceWinterGnat";
import { createSootstripeShrewView } from "./SootstripeShrewView";
import { createSpecklefinBurbot } from "./SpecklefinBurbot";
import { createTawnybankLemming } from "./TawnybankLemming";
import { createEmbertailMidge } from "./WinterRelayMidgeView";
import { createAmbercrestWaxwing } from "./ambercrestWaxwing";
import { createBarkstripeChipmunk } from "./barkstripeChipmunk";
import { createCopperbarkPillbug } from "./copperbarkPillbug";
import { createCranberryRedpoll } from "./cranberryRedpoll";
import { createDuskstepReindeer } from "./duskstepReindeer";
import { createRimebackWolverine } from "./rimebackWolverine";
import { createRimefaceOwl } from "./rimefaceOwl";
import { createRimewireStonefly } from "./rimewireStonefly";
import { createSilverboughGlider } from "./silverboughGlider";
import { createSilverlegSnowFly } from "./silverlegSnowFly";
import { createSlatebackTreecreeper } from "./slatebackTreecreeper";
import { createSnowSpringtails } from "./snowSpringtails";
import { createSnowmantleGoshawk } from "./snowmantleGoshawk";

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
    createSlatehornChamois(scene, world, gen, reducedMotion),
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
    createSilverboughGlider(scene, world, gen),
    createSlatebackTreecreeper(scene, world, gen),
    createSableScorpionfly(scene, world, gen),
    createAshcapJay(scene, world, gen),
    createRuskbankMink(scene, world, gen),
    createSpecklefinBurbot(scene, world, gen),
    createAldercrestGrouse(scene, world, gen),
    createTawnybankLemming(scene, world, gen),
    createSlateglintSnowfinch(scene, world, gen),
    createSootlaceWinterGnat(scene, world, gen),
    createPinemaskBadger(scene, world, gen),
    createGalestripeShrike(scene, world, gen),
    createPeatcrestSnipe(scene, world, gen),
    createOchrecrestLark(scene, world, gen),
    createCoppercapKinglet(scene, world, gen),
    createRimecrestKestrel(scene, world, gen),
    createSilveroarBoatman(scene, world, gen),
    createSlatebackIceCrawler(scene, world, gen),
    createAshstripeBadger(scene, world, gen),
    createPinecacheNutcracker(scene, world, gen),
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
