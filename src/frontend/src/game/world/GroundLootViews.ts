import type { RunState } from "@/core/types";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import {
  TEX,
  type TextureGenerator,
  originOf,
  registerLootTextures,
} from "../textures/registerTextures";

const LOOT_TINT: Record<string, number> = {
  berry: 0xe0485a,
  ration: 0xe0a05a,
  warm_stew: 0xe08a4a,
  bandage: 0xf4f0e8,
  ember_seal: 0xff7a3a,
  ingot: 0xaecdf0,
  raw_meat: 0xc84160,
  pelt: 0xb88b6a,
  resin: 0xe5b632,
  charcoal: 0x717c90,
  iron_scrap: 0x8eb2c0,
  feather: 0xb4a0e0,
  herb: 0x82cb95,
  ember_dust: 0xff6843,
};

export class GroundLootViews {
  private readonly loot = new Map<string, Phaser.GameObjects.Image>();
  private readonly freeLoot: Phaser.GameObjects.Image[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    gen: TextureGenerator,
  ) {
    registerLootTextures(scene, gen, LOOT_TINT);
  }

  sync(state: RunState, timeSec: number): void {
    for (const id of this.loot.keys()) {
      if (Object.hasOwn(state.groundLoot, id)) continue;
      this.freeLoot.push(this.loot.get(id)!.setVisible(false));
      this.loot.delete(id);
    }
    for (const id in state.groundLoot) {
      if (!Object.hasOwn(state.groundLoot, id)) continue;
      const item = state.groundLoot[id];
      let image = this.loot.get(id);
      if (!image) {
        const key = Object.hasOwn(LOOT_TINT, item.itemId)
          ? TEX.lootByItem(item.itemId)
          : TEX.lootOrb;
        const origin = originOf(key);
        image =
          this.freeLoot.pop()?.setTexture(key).setVisible(true).setToTop() ??
          this.scene.add.image(0, 0, key);
        image.setOrigin(origin.x, origin.y).setDepth(RENDER_DEPTH.groundLoot);
        this.loot.set(id, image);
      }
      image.setPosition(
        item.x,
        item.y - 2 + Math.sin(timeSec * 4 + item.x) * 1.5,
      );
    }
  }
}
