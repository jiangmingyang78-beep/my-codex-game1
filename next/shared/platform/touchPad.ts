export interface Direction {
  x: number;
  y: number;
}

const BUTTONS = [
  { label: "Move north", text: "▲", x: 0, y: -1, area: "north" },
  { label: "Move west", text: "◀", x: -1, y: 0, area: "west" },
  { label: "Move east", text: "▶", x: 1, y: 0, area: "east" },
  { label: "Move south", text: "▼", x: 0, y: 1, area: "south" },
] as const;

/**
 * Four-button direction pad. Reports the combined held direction
 * (normalized) through `onChange` whenever it changes. Pointer events
 * cover mouse and touch; buttons keep working while held.
 */
export function createTouchPad(
  parent: HTMLElement,
  onChange: (direction: Direction) => void,
): HTMLElement {
  const pad = document.createElement("div");
  pad.className = "touch-pad";
  const held = new Set<string>();

  const emit = () => {
    let x = 0;
    let y = 0;
    for (const button of BUTTONS) {
      if (held.has(button.area)) {
        x += button.x;
        y += button.y;
      }
    }
    const length = Math.hypot(x, y);
    onChange(length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length });
  };

  for (const button of BUTTONS) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "touch-pad-button";
    element.style.gridArea = button.area;
    element.textContent = button.text;
    element.setAttribute("aria-label", button.label);
    const press = (event: PointerEvent) => {
      event.preventDefault();
      held.add(button.area);
      emit();
    };
    const release = () => {
      if (held.delete(button.area)) emit();
    };
    element.addEventListener("pointerdown", press);
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("pointerleave", release);
    element.addEventListener("contextmenu", (event) => event.preventDefault());
    pad.appendChild(element);
  }
  parent.appendChild(pad);
  return pad;
}

const KEY_DIRECTIONS: Record<string, Direction> = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/** WASD + arrow keys, reporting the combined held direction. */
export function attachKeyboard(onChange: (direction: Direction) => void): void {
  const held = new Set<string>();
  const emit = () => {
    let x = 0;
    let y = 0;
    for (const code of held) {
      x += KEY_DIRECTIONS[code].x;
      y += KEY_DIRECTIONS[code].y;
    }
    const length = Math.hypot(x, y);
    onChange(length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length });
  };
  window.addEventListener("keydown", (event) => {
    if (!(event.code in KEY_DIRECTIONS) || event.repeat) return;
    event.preventDefault();
    held.add(event.code);
    emit();
  });
  window.addEventListener("keyup", (event) => {
    if (held.delete(event.code)) emit();
  });
  window.addEventListener("blur", () => {
    held.clear();
    emit();
  });
}
