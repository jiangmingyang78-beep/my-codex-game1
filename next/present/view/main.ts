import * as THREE from "three";
import { cellIndex } from "../../shared/atlas";
import {
  type Atlas,
  Biome,
  LANDMARKS,
  type LandmarkId,
  REGION,
  SCALE,
  Surface,
} from "../../shared/contracts";
import { cellToPresentBlock, presentBlockToCell } from "../../shared/coords";
import { FpsMeter } from "../../shared/platform/fpsMeter";
import { loadAtlas } from "../../shared/platform/loadAtlas";
import { attachKeyboard, createTouchPad, type Direction } from "../../shared/platform/touchPad";
import {
  createWalk,
  PRESENT_SIZE_BLOCKS,
  screenToWorld,
  stepWalk,
  turnHeading,
  type Heading,
  type WalkState,
} from "../sim/walk";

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

function groundLevel(heightCm: number): number {
  return Math.min(24, Math.max(1, Math.round(heightCm / 100)));
}

function blockColor(atlas: Atlas, index: number): THREE.Color {
  const surface = atlas.surface[index];
  if (surface === Surface.Sea) return new THREE.Color(0x1d5f8a);
  if (surface === Surface.Fresh) return new THREE.Color(0x3d9db8);
  switch (atlas.biome[index]) {
    case Biome.Snow:
    case Biome.Alpine:
      return new THREE.Color(0xeef2f2);
    case Biome.Dune:
    case Biome.Beach:
      return new THREE.Color(0xe3c98f);
    case Biome.RedRock:
      return new THREE.Color(0xb96a4a);
    case Biome.Conifer:
      return new THREE.Color(0x2f6b46);
    case Biome.Wetland:
      return new THREE.Color(0x5d8a5a);
    case Biome.Savanna:
      return new THREE.Color(0xc2b46a);
    default:
      return new THREE.Color(0x6fae4e);
  }
}

async function start(): Promise<void> {
  const atlas = await loadAtlas();
  let state: WalkState = createWalk(atlas, LANDMARKS.camp);
  let heading: Heading = 0;
  let following = true;
  let keyboardDirection: Direction = { x: 0, y: 0 };
  let padDirection: Direction = { x: 0, y: 0 };

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const gl = renderer.getContext();
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const rendererName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : "";
  const softwareRenderer = /swiftshader|llvmpipe|software/i.test(rendererName);
  const pixelRatio = () =>
    softwareRenderer ? 0.5 : Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(sceneHost.clientWidth, sceneHost.clientHeight);
  sceneHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd3e8);
  scene.fog = new THREE.Fog(0x9fd3e8, 90, 220);
  const camera = new THREE.PerspectiveCamera(
    50,
    sceneHost.clientWidth / Math.max(1, sceneHost.clientHeight),
    0.1,
    500,
  );
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a6b4a, 1.15));
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
  sun.position.set(40, 70, 25);
  scene.add(sun);

  // Merged exposed faces only (top of every block, sides where the
  // neighbour is lower): far fewer triangles than 16k instanced boxes,
  // which matters on software rendering and low-end phones.
  const size = PRESENT_SIZE_BLOCKS;
  // Draw-only terrain beyond REGION. The lighthouse sits near the east
  // edge, so at some headings much of the view past it was empty sky
  // below the horizon. This margin (in blocks) covers the camera frustum
  // ground footprint at 844x390 and 1280x720 from the lighthouse at all
  // four headings, and no more: camera distance 46, pitch 50 degrees,
  // fov 50, so the far ground edge is about 46 blocks past the target
  // and the widest side extent about 70 blocks at the far corners.
  // Beyond-region blocks convert manually through REGION/SCALE because
  // presentBlockToCell rightly throws outside REGION. Walking rules and
  // limits are unchanged: this terrain is never walkable or simulated.
  const margin = 56;
  const extSize = size + margin * 2;
  const levels = new Uint8Array(extSize * extSize);
  const colors: THREE.Color[] = [];
  for (let blockY = -margin; blockY < size + margin; blockY++) {
    for (let blockX = -margin; blockX < size + margin; blockX++) {
      const cell = {
        x: REGION.x + Math.floor(blockX / SCALE.presentBlocks),
        y: REGION.y + Math.floor(blockY / SCALE.presentBlocks),
      };
      const index = cellIndex(cell);
      levels[(blockY + margin) * extSize + (blockX + margin)] = groundLevel(
        atlas.heightCm[index],
      );
      colors.push(blockColor(atlas, index));
    }
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const vertexColors: number[] = [];
  const indices: number[] = [];
  const quad = (
    corners: [number, number, number][],
    normal: [number, number, number],
    color: THREE.Color,
    shade: number,
  ): void => {
    const base = positions.length / 3;
    for (const corner of corners) {
      positions.push(corner[0], corner[1], corner[2]);
      normals.push(normal[0], normal[1], normal[2]);
      vertexColors.push(color.r * shade, color.g * shade, color.b * shade);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const freshMarks: { x: number; y: number; level: number }[] = [];
  const seaMarks: { x: number; y: number; level: number }[] = [];
  const treeMarks: { x: number; y: number; level: number }[] = [];
  for (let blockY = -margin; blockY < size + margin; blockY++) {
    for (let blockX = -margin; blockX < size + margin; blockX++) {
      const level = levels[(blockY + margin) * extSize + (blockX + margin)];
      const color = colors[(blockY + margin) * extSize + (blockX + margin)];
      const x0 = blockX;
      const x1 = blockX + 1;
      const z0 = blockY;
      const z1 = blockY + 1;
      quad(
        [[x0, level, z1], [x1, level, z1], [x1, level, z0], [x0, level, z0]],
        [0, 1, 0],
        color,
        1,
      );
      const neighbours = [
        { dx: 1, dy: 0, shade: 0.78, corners: [[x1, 0, z1], [x1, 0, z0], [x1, level, z0], [x1, level, z1]] as [number, number, number][], normal: [1, 0, 0] as [number, number, number] },
        { dx: -1, dy: 0, shade: 0.66, corners: [[x0, 0, z0], [x0, 0, z1], [x0, level, z1], [x0, level, z0]] as [number, number, number][], normal: [-1, 0, 0] as [number, number, number] },
        { dx: 0, dy: 1, shade: 0.86, corners: [[x0, 0, z1], [x1, 0, z1], [x1, level, z1], [x0, level, z1]] as [number, number, number][], normal: [0, 0, 1] as [number, number, number] },
        { dx: 0, dy: -1, shade: 0.58, corners: [[x1, 0, z0], [x0, 0, z0], [x0, level, z0], [x1, level, z0]] as [number, number, number][], normal: [0, 0, -1] as [number, number, number] },
      ];
      for (const neighbour of neighbours) {
        const nx = blockX + neighbour.dx;
        const ny = blockY + neighbour.dy;
        const neighbourLevel =
          nx < -margin || ny < -margin || nx >= size + margin || ny >= size + margin
            ? 0
            : levels[(ny + margin) * extSize + (nx + margin)];
        if (neighbourLevel >= level) continue;
        const corners = neighbour.corners.map(
          (corner) =>
            [corner[0], corner[1] === 0 ? neighbourLevel : corner[1], corner[2]] as [
              number,
              number,
              number,
            ],
        );
        quad(corners, neighbour.normal, color, neighbour.shade);
      }
      if (blockX < 0 || blockY < 0 || blockX >= size || blockY >= size) continue;
      const cell = presentBlockToCell({ x: blockX, y: blockY });
      const index = cellIndex(cell);
      if (atlas.surface[index] !== Surface.Land && blockX % 2 === 0 && blockY % 2 === 0) {
        const mark = { x: blockX + 0.5, y: blockY + 0.5, level };
        if (atlas.surface[index] === Surface.Fresh) freshMarks.push(mark);
        else seaMarks.push(mark);
      }
      if (atlas.surface[index] === Surface.Land && atlas.tree[index] > 170 && (blockX + blockY) % 3 === 0) {
        treeMarks.push({ x: blockX + 0.5, y: blockY + 0.5, level });
      }
    }
  }
  const groundGeometry = new THREE.BufferGeometry();
  groundGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  groundGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  groundGeometry.setAttribute("color", new THREE.Float32BufferAttribute(vertexColors, 3));
  groundGeometry.setIndex(indices);
  const ground = new THREE.Mesh(
    groundGeometry,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  scene.add(ground);
  const matrix = new THREE.Matrix4();

  // Water is marked by shape as well as colour, and the two waters
  // differ from each other: fresh water gets flat discs lying on the
  // surface, the sea gets raised diamonds. Silhouette, not just colour,
  // tells them apart.
  const fresh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.08, 12),
    new THREE.MeshLambertMaterial({ color: 0xeaf7ff }),
    Math.max(1, freshMarks.length),
  );
  freshMarks.forEach((mark, i) => {
    matrix.identity();
    matrix.setPosition(mark.x, mark.level + 0.05, mark.y);
    fresh.setMatrixAt(i, matrix);
  });
  fresh.count = freshMarks.length;
  scene.add(fresh);
  const sea = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.42, 0.3, 4),
    new THREE.MeshLambertMaterial({ color: 0xdff4ff }),
    Math.max(1, seaMarks.length),
  );
  seaMarks.forEach((mark, i) => {
    matrix.identity();
    matrix.setPosition(mark.x, mark.level + 0.16, mark.y);
    sea.setMatrixAt(i, matrix);
  });
  sea.count = seaMarks.length;
  scene.add(sea);

  const trees = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.42, 1.5, 6),
    new THREE.MeshLambertMaterial({ color: 0x245c38 }),
    Math.max(1, treeMarks.length),
  );
  treeMarks.forEach((mark, i) => {
    matrix.identity();
    matrix.setPosition(mark.x, mark.level + 0.75, mark.y);
    trees.setMatrixAt(i, matrix);
  });
  trees.count = treeMarks.length;
  scene.add(trees);

  const levelAt = (blockX: number, blockY: number): number => {
    const cell = presentBlockToCell({
      x: Math.min(size - 1, Math.max(0, Math.floor(blockX))),
      y: Math.min(size - 1, Math.max(0, Math.floor(blockY))),
    });
    return groundLevel(atlas.heightCm[cellIndex(cell)]);
  };

  const landmarkWorld = new Map<LandmarkId, THREE.Vector3>();
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    const block = cellToPresentBlock(LANDMARKS[id]);
    const x = block.x + 1;
    const z = block.y + 1;
    const y = levelAt(block.x, block.y);
    landmarkWorld.set(id, new THREE.Vector3(x, y, z));
    const group = new THREE.Group();
    group.position.set(x, y, z);
    if (id === "lighthouse") {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.2, 11, 10),
        new THREE.MeshLambertMaterial({ color: 0xf2ede2 }),
      );
      tower.position.y = 5.5;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.34, 8, 20),
        new THREE.MeshLambertMaterial({ color: 0xd8543c }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 8.6;
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd27a }),
      );
      lamp.position.y = 11.4;
      group.add(tower, ring, lamp);
    } else if (id === "ancient_tree") {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.6, 3.4, 7),
        new THREE.MeshLambertMaterial({ color: 0x6b4a2f }),
      );
      trunk.position.y = 1.7;
      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 10, 8),
        new THREE.MeshLambertMaterial({ color: 0x2f7a44 }),
      );
      canopy.position.y = 4.6;
      group.add(trunk, canopy);
    } else if (id === "camp" || id === "relay_fire") {
      const fire = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 2.2, 8),
        new THREE.MeshBasicMaterial({ color: 0xff9a3c }),
      );
      fire.position.y = 1.1;
      group.add(fire);
    } else {
      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 3.2, 1.7),
        new THREE.MeshLambertMaterial({ color: 0xcbbfa5 }),
      );
      marker.position.y = 1.6;
      group.add(marker);
    }
    scene.add(group);
  }

  const character = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.42, 0.9, 4, 10),
    new THREE.MeshLambertMaterial({ color: 0xd8543c }),
  );
  scene.add(character);

  const cameraTarget = new THREE.Vector3(state.x, levelAt(state.x, state.y), state.y);
  const placeCamera = (): void => {
    const distance = 46;
    const pitch = (50 * Math.PI) / 180;
    const horizontal = Math.cos(pitch) * distance;
    // Heading 0: camera south of the target looking north. Each turn
    // orbits the camera 90 degrees around the target.
    const offsets = [
      { x: 0, z: horizontal },
      { x: -horizontal, z: 0 },
      { x: 0, z: -horizontal },
      { x: horizontal, z: 0 },
    ] as const;
    const offset = offsets[heading];
    camera.position.set(
      cameraTarget.x + offset.x,
      cameraTarget.y + Math.sin(pitch) * distance,
      cameraTarget.z + offset.z,
    );
    camera.lookAt(cameraTarget);
  };

  const projected = new THREE.Vector3();
  const screenPosition = (id: LandmarkId): { x: number; y: number } => {
    const world = landmarkWorld.get(id);
    if (!world) return { x: -1000, y: -1000 };
    projected.copy(world);
    projected.y += id === "lighthouse" ? 8.6 : 2.4;
    projected.project(camera);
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

  const turn = (turns: number): void => {
    heading = turnHeading(heading, turns);
    placeCamera();
    updateLabels();
  };
  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyQ") turn(-1);
    if (event.code === "KeyE") turn(1);
  });
  const buttons = document.createElement("div");
  buttons.className = "control-buttons";
  for (const [label, turns] of [
    ["Turn left", -1],
    ["Turn right", 1],
  ] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "control-button";
    button.textContent = label;
    button.addEventListener("click", () => turn(turns));
    buttons.appendChild(button);
  }
  createTouchPad(controlsHost, (direction) => {
    padDirection = direction;
    if (direction.x !== 0 || direction.y !== 0) following = true;
  });
  controlsHost.appendChild(buttons);
  attachKeyboard((direction) => {
    keyboardDirection = direction;
    if (direction.x !== 0 || direction.y !== 0) following = true;
  });

  const resize = (): void => {
    const width = sceneHost.clientWidth;
    const height = Math.max(1, sceneHost.clientHeight);
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    placeCamera();
    updateLabels();
  };
  window.addEventListener("resize", resize);

  const focusLandmark = (id: string): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      const world = landmarkWorld.get(id as LandmarkId);
      if (!world || !(id in LANDMARKS)) {
        reject(new Error(`unknown landmark ${id}`));
        return;
      }
      // Instant jump (declared in the PR); resolve once inside the view.
      // Camera only: the character does not move, and any movement input
      // sets following again, so the camera returns to the character.
      following = false;
      cameraTarget.copy(world);
      placeCamera();
      const deadline = performance.now() + 2000;
      const check = () => {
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

  const goButton = document.createElement("button");
  goButton.type = "button";
  goButton.className = "control-button";
  goButton.textContent = "Go to lighthouse";
  goButton.addEventListener("click", () => {
    void focusLandmark("lighthouse");
  });
  buttons.prepend(goButton);

  window.__graybox = {
    ready: false,
    get landmarks() {
      const result: Record<string, { x: number; y: number }> = {};
      for (const id of Object.keys(LANDMARKS) as LandmarkId[]) result[id] = screenPosition(id);
      return result;
    },
    get player() {
      return presentBlockToCell({ x: Math.floor(state.x), y: Math.floor(state.y) });
    },
    get heading() {
      return heading;
    },
    focus: focusLandmark,
  };

  let last = performance.now();
  const frame = (now: number): void => {
    requestAnimationFrame(frame);
    fps.frame(now);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const screen =
      keyboardDirection.x !== 0 || keyboardDirection.y !== 0
        ? keyboardDirection
        : padDirection;
    state = stepWalk(state, atlas, screenToWorld(screen, heading), dt);
    const y = levelAt(state.x, state.y);
    character.position.set(state.x, y + 0.95, state.y);
    if (following) cameraTarget.set(state.x, y, state.y);
    placeCamera();
    renderer.render(scene, camera);
    updateLabels();
  };
  placeCamera();
  requestAnimationFrame(frame);
  document.body.dataset.ready = "true";
  if (window.__graybox) window.__graybox.ready = true;
}

start().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const banner = document.createElement("p");
  banner.textContent = `Could not load the atlas: ${message}`;
  sceneHost.appendChild(banner);
  throw error;
});
