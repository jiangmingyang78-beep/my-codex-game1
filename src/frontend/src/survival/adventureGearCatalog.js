import gearData from "../data/adventureGear.json";

export function createAdventureGearCatalog({
  defineContent,
  defineContentGroup,
  commissionBoard,
  landmarks,
}) {
  const blessings = gearData.blessings.map(([id, x, y, label, color, mods]) =>
    defineContent("blessing", id, { id, x, y, label, color, mods }),
  );
  const blades = defineContentGroup("equipment", gearData.blades);
  const gearBases = {
    ...Object.fromEntries(
      Object.keys(blades)
        .filter((key) => key !== "worn")
        .map((key) => [
          key,
          { slot: "weapon", mods: (q) => ({ power: 0.21 * q }) },
        ]),
    ),
    leather: {
      slot: "armor",
      mods: (q) => ({ health: 1, guard: 0.075 + q * 0.038, speed: 0.025 }),
    },
    mail: {
      slot: "armor",
      mods: (q) => ({ health: 2, guard: 0.14 + q * 0.047, speed: -0.07 }),
    },
    runner: {
      slot: "boots",
      mods: (q) => ({ speed: 0.08 + q * 0.037 }),
    },
    swift: {
      slot: "boots",
      mods: (q) => ({ speed: 0.05 + q * 0.03, haste: 0.045 + q * 0.03 }),
    },
    ember: {
      slot: "charm",
      mods: (q) => ({ power: 0.16 + q * 0.085, haste: 0.06 }),
    },
    heart: {
      slot: "charm",
      mods: (q) => ({ health: q >= 2 ? 2 : 1, guard: 0.04 + q * 0.025 }),
    },
  };
  const treasures = gearData.treasures.map(([id, x, y, style, pool, tiers]) =>
    defineContent("chest", id, { x, y, style, pool, tiers }),
  );
  const adventureSites = [commissionBoard, ...landmarks];
  const wornWeapon = defineContent("equipment", "worn", {
    id: blades.worn.contentId,
    base: "worn",
    slot: "weapon",
    tier: 0,
    mods: {},
  });
  const actionTiles = [
    ...blessings.map((a) => ({ ...a, type: "blessing" })),
    ...treasures.map((a) => ({
      ...a,
      name: gearData.chestStyles[a.style].name,
      type: "treasure",
    })),
  ];
  const forgedSword = defineContent("stock", "ironEdge", {
    ...blades.worn,
    power: 1.7,
    range: 34,
    delay: 0.3,
  });
  const emberSword = defineContent("stock", "emberBlade", {
    ...blades.worn,
    power: 2.6,
    range: 38,
    delay: 0.28,
    color: "#ff8a4c",
  });

  return {
    blessings,
    blades,
    gearBases,
    treasures,
    adventureSites,
    wornWeapon,
    actionTiles,
    forgedSword,
    emberSword,
  };
}
