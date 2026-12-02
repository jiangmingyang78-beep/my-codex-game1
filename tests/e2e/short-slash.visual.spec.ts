import { expect, test } from "./browser-fixture";
import { frame, nativeImage, setup } from "./snow-night-fixture";

test("Adventure short-cut sprite keeps one pivot and damage across both snow and dark mill rock", async ({
  page,
}, info) => {
  for (const [sceneName, x, y, tileId] of [
    ["snow", 824, 360, 0],
    ["dark-rock", 1032, 360, 4],
  ] as const) {
    await setup(page, "off");
    await frame(page);
    const result = await page.evaluate(
      async ({ x, y }) => {
        const load = (p: string) => import(/* @vite-ignore */ p);
        const [
          { heroAttack, currentWeapon },
          { acquireEnemy, releasePopulation },
        ] = await Promise.all([
          load("/src/systems/combat/heroAttack.ts"),
          load("/src/systems/combat/spawnPopulation.ts"),
        ]);
        const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
        const { state, sys } = Reflect.get(scene, "session");
        releasePopulation(state);
        Object.assign(state.hero, {
          x,
          y,
          facingX: 1,
          facingY: 0,
          attackCooldownSec: 0,
        });
        scene.cameras.main.stopFollow().centerOn(x + 9, y - 6);
        const target = acquireEnemy(
          "slash-test",
          "ash_wolf",
          "test",
          x + 14,
          y,
          30,
          null,
        );
        state.enemiesById[target.id] = target;
        const events: unknown[] = [];
        const expected = currentWeapon(state, sys).damage;
        heroAttack(state, sys, events);
        const view = Reflect.get(scene, "view");
        Reflect.get(scene, "present").call(
          scene,
          {
            events,
            unlockedNotes: [],
            unlockedHeroes: [],
            unlockedCrossMode: [],
            autosaved: false,
          },
          undefined,
          view,
        );
        Reflect.get(view.combatMotion, "update").call(view.combatMotion, 0, 47);
        const sprite = scene.children
          .getAll()
          .find(
            (object) =>
              Reflect.get(object, "texture")?.key === "adventure-short-cut",
          ) as Phaser.GameObjects.Image;
        const tile =
          sys.world.tiles[
            Math.floor(y / 16) * sys.world.widthTiles + Math.floor(x / 16)
          ];
        return {
          damage: 30 - target.hp,
          expected,
          tile,
          origin: [sprite.originX, sprite.originY],
          spriteFrame: sprite.frame.name,
          coordinates: [sprite.x, sprite.y],
          visible: sprite.visible,
        };
      },
      { x, y },
    );
    expect(result.tile).toBe(tileId);
    expect(result.origin).toEqual([0.5, 0.5]);
    expect(result.spriteFrame).toBe(2);
    expect(result.visible).toBe(true);
    expect(result.coordinates).toEqual([x, y]);
    expect(result.damage).toBe(result.expected);
    await nativeImage(page, info, `cut-${sceneName}`);
  }
});
