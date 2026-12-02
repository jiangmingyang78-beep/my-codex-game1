import { META_STORAGE_KEY } from "../shared/metaUnlocks.js";

export function bindInputPointer(deps) {
  const {
    canvas,
    getState,
    setInteractionBuffered,
    heldTool,
    writeSave,
    canvasTile,
    tappedTerrainAction,
    getCraftJob,
    getPointerPress,
    setPointerPress,
    setMousePosition,
    setPointerSelection,
    refreshCrossModeUnlocks,
    unlockAudio,
  } = deps;

  function matchesPointer(press, event) {
    return press?.id === event.pointerId;
  }

  function trackMouse(event) {
    const { mode, phase } = getState();
    if (phase !== "play") return;
    let position;
    if (mode === "survival" && event.pointerType !== "touch") {
      position = { x: event.clientX, y: event.clientY };
      setMousePosition(position);
    }
    const pointerPress = getPointerPress();
    if (!matchesPointer(pointerPress, event)) return;
    if (
      !pointerPress.touch &&
      !(event.buttons & (pointerPress.button === 2 ? 2 : 1))
    ) {
      setPointerPress(null);
    } else {
      pointerPress.position = position ?? {
        x: event.clientX,
        y: event.clientY,
      };
    }
  }

  canvas.addEventListener("pointerenter", trackMouse);
  canvas.addEventListener("pointermove", trackMouse);
  canvas.addEventListener("pointerdown", (event) => {
    const { mode, phase, tick } = getState();
    const rightClick = mode === "survival" && event.button === 2;
    if (
      phase !== "play" ||
      getCraftJob() ||
      (!rightClick && event.button !== 0)
    ) {
      return;
    }
    const cell = canvasTile(event.clientX, event.clientY);
    if (!cell || getPointerPress()) return;
    if (event.pointerType === "touch") setMousePosition(null);
    else trackMouse(event);
    setPointerPress({
      id: event.pointerId,
      button: event.button,
      touch: event.pointerType === "touch",
      start: tick,
      tool: heldTool(),
      position: { x: event.clientX, y: event.clientY },
      held: false,
      acted: false,
    });
  });
  canvas.addEventListener("contextmenu", (event) => {
    const { mode, phase } = getState();
    if (mode === "survival" && phase === "play") event.preventDefault();
  });
  function clearMatchingPointer(event) {
    if (matchesPointer(getPointerPress(), event)) setPointerPress(null);
  }

  canvas.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") setMousePosition(null);
    clearMatchingPointer(event);
  });
  window.addEventListener("pointerup", (event) => {
    const { mode, phase } = getState();
    const pressState = getPointerPress();
    if (!matchesPointer(pressState, event)) return;
    setPointerPress(null);
    if (
      event.button !== pressState.button ||
      pressState.held ||
      mode !== "survival" ||
      phase !== "play" ||
      getCraftJob()
    ) {
      return;
    }
    const cell = canvasTile(event.clientX, event.clientY);
    const action = cell && tappedTerrainAction(pressState, cell);
    if (action) {
      setPointerSelection(cell, action);
      setInteractionBuffered(true);
    }
  });
  window.addEventListener("pointercancel", clearMatchingPointer);
  window.addEventListener("pagehide", () => writeSave());
  window.addEventListener("pageshow", refreshCrossModeUnlocks);
  window.addEventListener("storage", (event) => {
    if (event.key === META_STORAGE_KEY || event.key === null) {
      refreshCrossModeUnlocks();
    }
  });
  for (const event of ["pointerdown", "keydown"]) {
    window.addEventListener(event, unlockAudio, { passive: true, once: true });
  }
}
