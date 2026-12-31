import * as THREE from "three";
import { cellIndex } from "../../shared/atlas";
import { LANDMARKS, type LandmarkId, Surface } from "../../shared/contracts";
import { cellToHex, hexToCell } from "../../shared/coords";
import { FpsMeter } from "../../shared/platform/fpsMeter";
import { loadAtlas } from "../../shared/platform/loadAtlas";
import { HexMap } from "../../vendor/hex-world/src/map/HexMap.js";
import { offsetToHex } from "../../vendor/hex-world/src/math/HexCoord.js";
import { hexToWorld } from "../../vendor/hex-world/src/math/HexLayout.js";
import { HexWorld } from "../../vendor/hex-world/src/world/HexWorld.js";

const MAP_WIDTH = 224;
const MAP_HEIGHT = 162;
/** Terrain index by biome, in contract order from Meadow to Water. */
const TERRAIN_BY_BIOME = [0, 0, 1, 1, 4, 0, 2, 4, 3, 1, 0, 0, 5] as const;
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

async function start(): Promise<void> {
  const atlas = await loadAtlas();
  const map = new HexMap({ width: MAP_WIDTH, height: MAP_HEIGHT });
  for (let row = 0; row < MAP_HEIGHT; row++) {
    for (let col = 0; col < MAP_WIDTH; col++) {
      const cell = hexToCell({ col, row });
      const index = cellIndex(cell);
      const surface = atlas.surface[index];
      const heightCm = atlas.heightCm[index];
      let elevation: number;
      if (surface === Surface.Sea) {
        elevation = -2;
      } else {
        elevation = Math.round(Math.sqrt(Math.max(0, heightCm / 100)) * 1.6);
        if (surface === Surface.Fresh) elevation -= 1;
      }
      map.setElevation(col, row, elevation);
      map.setTerrain(col, row, TERRAIN_BY_BIOME[atlas.biome[index]]);
    }
  }
  map.computeWaterSurfaces();

  const shadows = new URLSearchParams(window.location.search).get("shadows") === "1";
  const world = await HexWorld.create({
    container: sceneHost,
    map,
    sky: true,
    skirt: true,
    geometryOptions: { colorMode: "flat", perturbStrength: 0, elevPerturbStrength: 0 },
    shadows,
    chunkSize: 16,
    loadRadius: 7,
    chunkWorker: true,
    camera: {
      far: 1400,
      minDistance: 10,
      maxDistance: 520,
      initialDistance: 60,
      initialPitch: 52,
    },
  });
  const gl = world.renderer.getContext();
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const rendererName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : "";
  const softwareRenderer = /swiftshader|llvmpipe|software/i.test(rendererName);
  world.renderer.setPixelRatio(softwareRenderer ? 0.5 : Math.min(window.devicePixelRatio, 2));
  world.renderer.setSize(sceneHost.clientWidth, sceneHost.clientHeight);
  world.renderer.domElement.style.touchAction = "none";

  const landmarkWorld = new Map<LandmarkId, THREE.Vector3>();
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    const hex = cellToHex(LANDMARKS[id]);
    const pos = hexToWorld(world.layout, offsetToHex(hex.col, hex.row));
    const elevation = map.getElevation(hex.col, hex.row);
    const y = elevation * 0.5;
    landmarkWorld.set(id, new THREE.Vector3(pos.x, y, pos.z));
    const group = new THREE.Group();
    group.position.set(pos.x, y, pos.z);
    if (id === "lighthouse") {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.75, 7, 10),
        new THREE.MeshLambertMaterial({ color: 0xf2ede2 }),
      );
      tower.position.y = 3.5;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.22, 8, 20),
        new THREE.MeshLambertMaterial({ color: 0xd8543c }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 5.4;
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd27a }),
      );
      lamp.position.y = 7.2;
      group.add(tower, ring, lamp);
    } else if (id === "ancient_tree") {
      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(1.3, 10, 8),
        new THREE.MeshLambertMaterial({ color: 0x2f7a44 }),
      );
      canopy.position.y = 2.2;
      group.add(canopy);
    } else if (id === "camp" || id === "relay_fire") {
      const fire = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 1.4, 8),
        new THREE.MeshBasicMaterial({ color: 0xff9a3c }),
      );
      fire.position.y = 0.7;
      group.add(fire);
    } else {
      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(1, 2, 1),
        new THREE.MeshLambertMaterial({ color: 0xcbbfa5 }),
      );
      marker.position.y = 1;
      group.add(marker);
    }
    world.scene.add(group);
  }

  const camp = landmarkWorld.get("camp");
  if (camp) world.controls.snapTo(camp.x, camp.z);

  const projected = new THREE.Vector3();
  const screenPosition = (id: LandmarkId): { x: number; y: number } => {
    const pos = landmarkWorld.get(id);
    if (!pos) return { x: -1000, y: -1000 };
    projected.copy(pos);
    projected.y += id === "lighthouse" ? 5.4 : 1.6;
    projected.project(world.camera);
    return {
      x: ((projected.x + 1) / 2) * window.innerWidth,
      y: ((1 - projected.y) / 2) * window.innerHeight,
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

  const focus = (id: string): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      const pos = landmarkWorld.get(id as LandmarkId);
      if (!pos || !(id in LANDMARKS)) {
        reject(new Error(`unknown landmark ${id}`));
        return;
      }
      // Instant jump (declared in the PR); resolve once inside the view.
      world.controls.snapTo(pos.x, pos.z);
      const deadline = performance.now() + 2000;
      const check = () => {
        const screen = screenPosition(id as LandmarkId);
        if (
          screen.x >= 0 &&
          screen.x <= window.innerWidth &&
          screen.y >= 0 &&
          screen.y <= window.innerHeight
        ) {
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
    void focus("lighthouse");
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
    player: null,
    focus,
  };

  world.onFrame = () => {
    fps.frame(performance.now());
    updateLabels();
  };
  window.addEventListener("resize", () => {
    world.renderer.setPixelRatio(softwareRenderer ? 0.5 : Math.min(window.devicePixelRatio, 2));
    updateLabels();
  });
  updateLabels();
  document.body.dataset.ready = "true";
  window.__graybox.ready = true;
}

start().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const banner = document.createElement("p");
  banner.textContent = `Could not load the atlas: ${message}`;
  sceneHost.appendChild(banner);
  throw error;
});
