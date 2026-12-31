import Phaser from "phaser";
import { cellIndex } from "../../shared/atlas";
import {
  type Atlas,
  Biome,
  LANDMARKS,
  type LandmarkId,
  Surface,
} from "../../shared/contracts";
import { cellToPastTile, pastTileToCell } from "../../shared/coords";
import { FpsMeter } from "../../shared/platform/fpsMeter";
import { loadAtlas } from "../../shared/platform/loadAtlas";
import { attachKeyboard, createTouchPad, type Direction } from "../../shared/platform/touchPad";
import { createWalk, PAST_SIZE_TILES, stepWalk, type WalkState } from "../sim/walk";

const TILE = 16;
const LABELS: Record<LandmarkId, string> = {
  camp: "Camp",
  dais: "Dais",
  sluice: "Sluice",
  mill: "Mill",
  lighthouse: "Lighthouse",
  ancient_tree: "Ancient tree",
  relay_fire: "Relay fire",
  stele: "Stele",
};

interface GrayboxHook {
  ready: boolean;
  landmarks: Record<string, { x: number; y: number }>;
  player: { x: number; y: number } | null;
  heading?: number;
  focus: (id: string) => Promise<void>;
}

declare global {
  interface Window {
    __graybox?: GrayboxHook;
  }
}

function required<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`missing ${selector}`);
  return element;
}

const sceneHost = required<HTMLDivElement>("#scene");
const labelsHost = required<HTMLDivElement>("#labels");
const controlsHost = required<HTMLDivElement>("#controls");
const fps = new FpsMeter(required<HTMLDivElement>("#fps"));

const labelElements = new Map<LandmarkId, HTMLDivElement>();
for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
  const label = document.createElement("div");
  label.className = "landmark-label";
  label.textContent = LABELS[id];
  labelsHost.appendChild(label);
  labelElements.set(id, label);
}

let keyboardDirection: Direction = { x: 0, y: 0 };
let padDirection: Direction = { x: 0, y: 0 };
let following = true;
let cameraFollowing = false;
attachKeyboard((direction) => {
  keyboardDirection = direction;
  if (direction.x !== 0 || direction.y !== 0) following = true;
});
createTouchPad(controlsHost, (direction) => {
  padDirection = direction;
  if (direction.x !== 0 || direction.y !== 0) following = true;
});
// (focusTile is cleared in update() once following resumes.)

function tileIndex(atlas: Atlas, tileX: number, tileY: number): number {
  const cell = pastTileToCell({ x: tileX, y: tileY });
  const index = cellIndex(cell);
  const surface = atlas.surface[index];
  if (surface === Surface.Sea) return 2;
  if (surface === Surface.Fresh) return 1;
  const biome = atlas.biome[index];
  // Forest tile by tree density as well as biome (same threshold as the
  // Present): biome alone left the lighthouse coast blank. Visual only;
  // walking rules live in sim and do not read this.
  if (atlas.tree[index] > 170) return 4;
  if (biome === Biome.Snow || biome === Biome.Alpine) return 3;
  if (biome === Biome.Conifer || biome === Biome.Broadleaf) return 4;
  return 0;
}

/** Tile patterns differ by shape, not colour alone: waves, slashes, dots. */
function makeTileset(scene: Phaser.Scene): void {
  const texture = scene.textures.createCanvas("tiles", TILE * 5, TILE);
  if (!texture) throw new Error("could not create tile texture");
  const ctx = texture.getContext();
  const fills = ["#39434f", "#274b5c", "#16283d", "#aeb9c4", "#2c3a3a"];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = fills[i];
    ctx.fillRect(i * TILE, 0, TILE, TILE);
  }
  // Fresh water (tile 1): straight horizontal lines. Sea (tile 2):
  // waves. The shapes differ, so the two waters tell apart without colour.
  ctx.strokeStyle = "#bfe6f2";
  ctx.lineWidth = 1.5;
  for (const y of [4, 9, 14]) {
    ctx.beginPath();
    ctx.moveTo(TILE + 1, y);
    ctx.lineTo(TILE + 15, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "#7fb2c9";
  for (const y of [4, 9, 14]) {
    ctx.beginPath();
    ctx.moveTo(TILE * 2 + 1, y);
    ctx.quadraticCurveTo(TILE * 2 + 5, y - 3, TILE * 2 + 8, y);
    ctx.quadraticCurveTo(TILE * 2 + 11, y + 3, TILE * 2 + 15, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#e8eef4";
  for (const [x, y] of [[3, 4], [11, 7], [6, 12], [13, 13]] as const) {
    ctx.fillRect(TILE * 3 + x, y, 2, 2);
  }
  ctx.fillStyle = "#17251f";
  for (const x of [3, 10]) {
    ctx.beginPath();
    ctx.moveTo(TILE * 4 + x + 2, 2);
    ctx.lineTo(TILE * 4 + x + 5, 13);
    ctx.lineTo(TILE * 4 + x - 1, 13);
    ctx.closePath();
    ctx.fill();
  }
  texture.refresh();
}

function makeGlow(scene: Phaser.Scene): void {
  const size = 192;
  const texture = scene.textures.createCanvas("glow", size, size);
  if (!texture) throw new Error("could not create glow texture");
  const ctx = texture.getContext();
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,166,66,0.55)");
  gradient.addColorStop(0.55, "rgba(255,120,40,0.22)");
  gradient.addColorStop(1, "rgba(255,100,30,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  texture.refresh();
}

async function start(): Promise<void> {
  const atlas = await loadAtlas();
  let state: WalkState = createWalk(atlas, LANDMARKS.camp);
  const landmarkTiles = new Map<LandmarkId, { x: number; y: number }>();
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    landmarkTiles.set(id, cellToPastTile(LANDMARKS[id]));
  }

  let sceneRef: Phaser.Scene | null = null;
  let hero: Phaser.GameObjects.Arc | null = null;
  // Tile the camera is centred on while not following the hero. Phaser
  // Scale.RESIZE keeps the old scroll, so a viewport change shifts the
  // centre by half the size change unless we centre again on resize.
  let focusTile: { x: number; y: number } | null = null;
  const centreOnFocus = (): void => {
    if (!sceneRef || !focusTile || following) return;
    sceneRef.cameras.main.centerOn(
      focusTile.x * TILE + TILE / 2,
      focusTile.y * TILE + TILE / 2,
    );
  };

  const screenPosition = (id: LandmarkId): { x: number; y: number } => {
    const tile = landmarkTiles.get(id);
    if (!tile || !sceneRef) return { x: -1000, y: -1000 };
    const camera = sceneRef.cameras.main;
    return {
      x: (tile.x * TILE + TILE / 2 - camera.worldView.x) * camera.zoom,
      y: (tile.y * TILE + TILE / 2 - camera.worldView.y) * camera.zoom,
    };
  };

  const updateLabels = (): void => {
    for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
      const pos = screenPosition(id);
      const label = labelElements.get(id);
      if (!label) continue;
      const inside =
        pos.x >= 0 && pos.x <= window.innerWidth && pos.y >= 0 && pos.y <= window.innerHeight;
      label.style.display = inside ? "block" : "none";
      if (inside) {
        label.style.left = `${Math.min(window.innerWidth - 44, Math.max(44, pos.x))}px`;
        label.style.top = `${Math.min(window.innerHeight - 8, Math.max(24, pos.y))}px`;
      }
    }
  };

  class PastScene extends Phaser.Scene {
    create(): void {
      sceneRef = this;
      makeTileset(this);
      makeGlow(this);
      const data: number[][] = [];
      for (let y = 0; y < PAST_SIZE_TILES; y++) {
        const row: number[] = [];
        for (let x = 0; x < PAST_SIZE_TILES; x++) row.push(tileIndex(atlas, x, y));
        data.push(row);
      }
      const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
      const tileset = map.addTilesetImage("tiles", "tiles", TILE, TILE);
      if (!tileset) throw new Error("could not add tileset");
      map.createLayer(0, tileset, 0, 0);

      for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
        const tile = landmarkTiles.get(id);
        if (!tile) continue;
        const x = tile.x * TILE + TILE / 2;
        const y = tile.y * TILE + TILE / 2;
        if (id === "lighthouse") {
          this.add.rectangle(x, y - 34, 16, 76, 0xd8dde2).setStrokeStyle(2, 0x14181d);
          this.add.circle(x, y - 58, 15).setStrokeStyle(5, 0xffb347);
          this.add.circle(x, y - 72, 6, 0xffd27a);
        } else if (id === "camp" || id === "relay_fire") {
          this.add.image(x, y, "glow").setBlendMode(Phaser.BlendModes.ADD);
          this.add.triangle(x, y, 0, 10, 7, -8, 14, 10, 0xff9a3c);
        } else if (id === "ancient_tree") {
          this.add.circle(x, y - 12, 15, 0x24382c).setStrokeStyle(2, 0x0f1712);
          this.add.rectangle(x, y + 4, 6, 18, 0x4a3826);
        } else {
          this.add.rectangle(x, y - 8, 18, 24, 0x8b95a1).setStrokeStyle(2, 0x14181d);
        }
      }

      hero = this.add.circle(0, 0, 7, 0xf2c14e).setStrokeStyle(2, 0x14181d);
      const camera = this.cameras.main;
      camera.setBounds(0, 0, PAST_SIZE_TILES * TILE, PAST_SIZE_TILES * TILE);
      camera.setZoom(2);
      camera.startFollow(hero, true, 1, 1);
      cameraFollowing = true;
      this.scale.on("resize", () => {
        centreOnFocus();
        updateLabels();
      });
      document.body.dataset.ready = "true";
      if (window.__graybox) window.__graybox.ready = true;
    }

    update(_time: number, deltaMs: number): void {
      fps.frame(performance.now());
      const direction =
        keyboardDirection.x !== 0 || keyboardDirection.y !== 0
          ? keyboardDirection
          : padDirection;
      state = stepWalk(state, atlas, direction, deltaMs / 1000);
      if (hero) hero.setPosition(state.x * TILE + TILE / 2, state.y * TILE + TILE / 2);
      const camera = this.cameras.main;
      if (following) focusTile = null;
      if (following && hero && !cameraFollowing) {
        camera.startFollow(hero, true, 1, 1);
        cameraFollowing = true;
      } else if (!following && cameraFollowing) {
        camera.stopFollow();
        cameraFollowing = false;
      }
      updateLabels();
    }
  }

  const focusLandmark = (id: string): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      const tile = landmarkTiles.get(id as LandmarkId);
      if (!tile || !(id in LANDMARKS)) {
        reject(new Error(`unknown landmark ${id}`));
        return;
      }
      if (!sceneRef) {
        reject(new Error("scene not ready"));
        return;
      }
      // Instant jump (declared in the PR); resolve once inside the view.
      // Camera only: the hero does not move, and any movement input sets
      // following again, so the camera returns to the hero.
      following = false;
      cameraFollowing = false;
      focusTile = tile;
      const camera = sceneRef.cameras.main;
      camera.stopFollow();
      centreOnFocus();
      const deadline = performance.now() + 2000;
      const check = () => {
        // Re-centre each check: a resize during focus must not leave
        // the landmark off-screen until the timeout.
        centreOnFocus();
        const pos = screenPosition(id as LandmarkId);
        if (pos.x >= 0 && pos.x <= window.innerWidth && pos.y >= 0 && pos.y <= window.innerHeight) {
          updateLabels();
          resolve();
        } else if (performance.now() > deadline) {
          reject(new Error(`focus ${id} timed out`));
        } else {
          setTimeout(check, 16);
        }
      };
      check();
    });

  const buttons = document.createElement("div");
  buttons.className = "control-buttons";
  const goButton = document.createElement("button");
  goButton.type = "button";
  goButton.className = "control-button";
  goButton.textContent = "Go to lighthouse";
  goButton.addEventListener("click", () => {
    void focusLandmark("lighthouse");
  });
  buttons.appendChild(goButton);
  controlsHost.appendChild(buttons);

  window.__graybox = {
    ready: false,
    get landmarks() {
      const result: Record<string, { x: number; y: number }> = {};
      for (const id of Object.keys(LANDMARKS) as LandmarkId[]) result[id] = screenPosition(id);
      return result;
    },
    get player() {
      return pastTileToCell({ x: Math.floor(state.x), y: Math.floor(state.y) });
    },
    focus: focusLandmark,
  };

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: sceneHost,
    backgroundColor: "#11161d",
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      parent: sceneHost,
      width: "100%",
      height: "100%",
    },
    render: { antialias: false },
    scene: PastScene,
    fps: { target: 60 },
  });
}

start().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const banner = document.createElement("p");
  banner.textContent = `Could not load the atlas: ${message}`;
  sceneHost.appendChild(banner);
  throw error;
});
