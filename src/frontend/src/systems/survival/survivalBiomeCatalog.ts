import frontier from "@/data/survivalFrontier.json";

export interface SurvivalBiome {
  readonly name: string;
  readonly floor: number;
  readonly land: string;
  readonly detail: string;
  readonly map: string;
  readonly tree: number;
  readonly rock: number;
  readonly lake: number;
  readonly fertile: boolean;
  readonly plant: string;
  readonly animal: string;
  readonly veins: readonly string[];
  readonly coal?: boolean;
}

export const SURVIVAL_BIOMES: readonly SurvivalBiome[] = [
  {
    name: "The meadow",
    floor: 1,
    land: "#3d5436",
    detail: "#5b6f45",
    map: "#88a065",
    tree: 0.1,
    rock: 0.05,
    lake: 0,
    fertile: true,
    plant: "berry",
    animal: "hare",
    veins: ["quartz"],
  },
  {
    name: "The Meereen",
    floor: 1,
    land: "#283f33",
    detail: "#405742",
    map: "#387351",
    tree: 0.32,
    rock: 0.04,
    lake: 0,
    fertile: true,
    plant: "herb",
    animal: "deer",
    veins: ["copper"],
  },
  {
    name: "The frozen swamp",
    floor: 4,
    land: "#34483e",
    detail: "#4b6b55",
    map: "#548e8a",
    tree: 0.11,
    rock: 0.03,
    lake: 0.4,
    fertile: true,
    plant: "reed",
    animal: "frog",
    veins: ["clay"],
  },
  {
    name: "Windworn Rocky Slope",
    floor: 3,
    land: "#4b423d",
    detail: "#746350",
    map: "#b18469",
    tree: 0.04,
    rock: 0.27,
    lake: 0,
    fertile: false,
    plant: "rockBloom",
    animal: "goat",
    veins: ["iron"],
    coal: true,
  },
  {
    name: "Extremely cold",
    floor: 4,
    land: "#50616e",
    detail: "#829399",
    map: "#a5bdc8",
    tree: 0.13,
    rock: 0.1,
    lake: 0.19,
    fertile: false,
    plant: "frostBerry",
    animal: "fox",
    veins: ["frostOre"],
  },
  {
    name: "Deep cedars",
    floor: 1,
    land: "#273d3d",
    detail: "#445c58",
    map: "#427974",
    tree: 0.36,
    rock: 0.08,
    lake: 0.12,
    fertile: true,
    plant: "pinecone",
    animal: "squirrel",
    veins: ["copper", "quartz"],
  },
  {
    name: "Ashes of the ground",
    floor: 3,
    land: "#694c3b",
    detail: "#967354",
    map: "#c58e5d",
    tree: 0.02,
    rock: 0.22,
    lake: 0,
    fertile: false,
    plant: "sandFruit",
    animal: "lizard",
    veins: ["salt"],
  },
  {
    name: "Hanaya",
    floor: 1,
    land: "#52603c",
    detail: "#6f8050",
    map: "#a0b56c",
    tree: 0.07,
    rock: 0.05,
    lake: 0,
    fertile: true,
    plant: "nectar",
    animal: "bee",
    veins: ["quartz", "clay"],
  },
  {
    name: "The fungus",
    floor: 4,
    land: "#463d50",
    detail: "#695977",
    map: "#9a78a1",
    tree: 0.25,
    rock: 0.06,
    lake: 0.18,
    fertile: true,
    plant: "glowcap",
    animal: "beetle",
    veins: ["iron", "frostOre"],
  },
  ...frontier,
];
