type Box = Pick<DOMRect, "left" | "top" | "right" | "bottom">;
export type PromptLayout = {
  width: number;
  height: number;
  areaWidth: number;
  areaHeight: number;
  controls: Box[];
};

const gap = 4;

// Prompt coordinates refer to its bottom center. Preserve the original
// projection whenever viewport clamping alone leaves the controls clear.
export function placePrompt(x: number, y: number, layout?: PromptLayout) {
  if (!layout) return { x, y };
  const { width, height, areaWidth, areaHeight, controls } = layout;
  const clampX = (v: number) => Math.max(8, Math.min(v, areaWidth - width - 8));
  const clampY = (v: number) =>
    Math.max(8, Math.min(v, areaHeight - height - 8));
  const left = clampX(x - width / 2);
  const top = clampY(y - height);
  function overlap(px: number, py: number) {
    let area = 0;
    for (const b of controls) {
      const w =
        Math.min(px + width, b.right + gap) - Math.max(px, b.left - gap);
      const h =
        Math.min(py + height, b.bottom + gap) - Math.max(py, b.top - gap);
      if (w > 0 && h > 0) area += w * h;
    }
    return area;
  }
  let least = overlap(left, top);
  if (!least) return { x, y };
  // Include corners between different controls, also on mirrored layouts.
  const xs = [left, 8, clampX(areaWidth)];
  const ys = [top, 8, clampY(areaHeight)];
  for (const b of controls) {
    xs.push(clampX(b.left - gap - width), clampX(b.right + gap));
    ys.push(clampY(b.top - gap - height), clampY(b.bottom + gap));
  }
  let distance = 0;
  let best = { x, y };
  for (const px of xs) {
    for (const py of ys) {
      const area = overlap(px, py);
      const move = (px - left) ** 2 + (py - top) ** 2;
      if (area < least || (area === least && move < distance)) {
        least = area;
        distance = move;
        best = { x: px + width / 2, y: py + height };
      }
    }
  }
  return best;
}

const selector =
  ".adventure-touch-directions, .adventure-touch-actions, [data-hud-actions], [data-hud-hotbar], .adventure-camp-shortcut";

// Cache geometry across camera updates. Only layout changes need DOM reads.
export function observePrompt(
  button: HTMLButtonElement,
  update: (layout: PromptLayout) => void,
) {
  const root = button.parentElement;
  if (!root) return;
  const measure = () => {
    const frame = root.getBoundingClientRect();
    const { width, height } = button.getBoundingClientRect();
    const controls: Box[] = [];
    for (const control of root.querySelectorAll(selector)) {
      const r = control.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      controls.push({
        left: r.left - frame.left,
        right: r.right - frame.left,
        top: r.top - frame.top,
        bottom: r.bottom - frame.top,
      });
    }
    button.style.setProperty("--prompt-width", `${width}px`);
    button.style.setProperty("--prompt-height", `${height}px`);
    update({
      width,
      height,
      areaWidth: frame.width,
      areaHeight: frame.height,
      controls,
    });
  };
  const resize = new ResizeObserver(measure);
  const connect = () => {
    resize.disconnect();
    resize.observe(root);
    resize.observe(button);
    for (const control of root.querySelectorAll(selector))
      resize.observe(control);
    measure();
  };
  const changes = new MutationObserver((records) => {
    for (const record of records) {
      if (
        record.type === "attributes" ||
        [...record.addedNodes, ...record.removedNodes].some(
          (n) =>
            n instanceof Element &&
            (n.matches(selector) || n.querySelector(selector)),
        )
      ) {
        connect();
        return;
      }
    }
  });
  changes.observe(root, {
    subtree: true,
    childList: true,
    attributeFilter: [
      "data-movement-side",
      "data-touch-mode",
      "data-large-hud",
    ],
  });
  connect();
  return () => {
    resize.disconnect();
    changes.disconnect();
  };
}
