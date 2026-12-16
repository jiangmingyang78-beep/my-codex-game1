// Orbit camera: yaw around the ecliptic pole, pitch above the ecliptic,
// zoom and a followed target. Goals are eased every frame.
const DEPTH = 2600;

export function createCamera() {
  return {
    yaw: -0.5, pitch: 1.0, zoom: 0.55,
    goal: { yaw: -0.5, pitch: 1.0, zoom: 0.55 },
    target: { x: 0, y: 0, z: 0 },
    follow: null,
    width: 1, height: 1,
    // Screen-space shift that keeps the focus clear of the inspector panel.
    offsetX: 0, offsetY: 0,
    // Manual translation in CSS pixels, independent of panel layout and zoom.
    panX: 0, panY: 0,
  };
}

export function setFocus(cam, body, zoom) {
  cam.follow = body;
  cam.goal.zoom = zoom;
  cam.panX = 0;
  cam.panY = 0;
}

export function stepCamera(cam) {
  const ease = 0.12;
  cam.yaw += (cam.goal.yaw - cam.yaw) * ease;
  cam.pitch += (cam.goal.pitch - cam.pitch) * ease;
  cam.zoom += (cam.goal.zoom - cam.zoom) * ease;
  const to = cam.follow?.pos ?? { x: 0, y: 0, z: 0 };
  for (const k of ["x", "y", "z"]) cam.target[k] += (to[k] - cam.target[k]) * ease;
}

/** Projects a world point to { x, y, depth, s } where s is pixels per world unit. */
export function project(cam, p) {
  const dx = p.x - cam.target.x, dy = p.y - cam.target.y, dz = p.z - cam.target.z;
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const x1 = dx * cy - dy * sy;
  const y1 = dx * sy + dy * cy;
  const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
  const depth = y1 * cp + dz * sp;
  const perspective = DEPTH / (DEPTH - Math.min(depth, DEPTH * 0.8) * 0.6);
  const s = cam.zoom * perspective * (Math.min(cam.width, cam.height) / 900);
  return {
    x: cam.width / 2 + cam.offsetX + cam.panX + x1 * s,
    y: cam.height / 2 + cam.offsetY + cam.panY + (y1 * sp - dz * cp) * s,
    depth, s,
  };
}

export function bindCameraInput(cam, canvas, onTap) {
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (drag || (e.button !== 0 && e.button !== 1)) return;
    const pan = e.button === 1;
    if (pan) e.preventDefault(); // Suppress browser autoscroll.
    drag = { id: e.pointerId, pan, x: e.clientX, y: e.clientY, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!(e.buttons & (drag.pan ? 4 : 1))) {
      drag = null;
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.pan) {
      cam.panX += dx;
      cam.panY += dy;
      return;
    }
    cam.goal.yaw -= dx * 0.005;
    cam.goal.pitch = Math.min(1.52, Math.max(0.12, cam.goal.pitch + dy * 0.004));
  });
  canvas.addEventListener("pointerup", (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.pan && e.button === 0 && drag.moved < 6) onTap(e.offsetX, e.offsetY);
    drag = null;
  });
  const cancel = (e) => {
    if (drag?.id === e.pointerId) drag = null;
  };
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("lostpointercapture", cancel);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      cam.goal.zoom = Math.min(14, Math.max(0.25, cam.goal.zoom * Math.exp(-e.deltaY * 0.0012)));
    },
    { passive: false },
  );
}
