import { INTERACT_REACH, SIZE, distance, point } from "./config.js";

export function createFarmCoordinates(deps, actionState) {
  const {
    canvas,
    getState,
    containsTile,
    setMessage,
    sound,
    clearAttackBuffer,
  } = deps;
  /** @param {{ x: number, y: number } | null} cell @returns {boolean | null} */
  function canReachCell(cell) {
    const { player } = getState();
    return (
      cell &&
      containsTile(cell.x, cell.y) &&
      distance(player, point(cell.x, cell.y)) <= INTERACT_REACH
    );
  }

  function canvasWorldPoint(clientX, clientY) {
    const { camera } = getState();
    const bounds = canvas.getBoundingClientRect();
    const x = (clientX - bounds.left) / bounds.width;
    const y = (clientY - bounds.top) / bounds.height;
    if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return null;
    return { x: x * canvas.width + camera.x, y: y * canvas.height + camera.y };
  }

  function worldCell(at) {
    return { x: Math.floor(at.x / SIZE), y: Math.floor(at.y / SIZE) };
  }

  function canvasTile(clientX, clientY) {
    const at = canvasWorldPoint(clientX, clientY);
    return at && worldCell(at);
  }

  function hoverCell() {
    return (
      actionState.mousePosition &&
      canvasTile(actionState.mousePosition.x, actionState.mousePosition.y)
    );
  }

  function facingCell() {
    const { player } = getState();
    const horizontal = Math.abs(player.dx) >= Math.abs(player.dy);
    const dx = horizontal ? Math.sign(player.dx) : 0;
    const dy = horizontal ? 0 : Math.sign(player.dy);
    const cell = worldCell(player);
    cell.x += dx;
    cell.y += dy;
    return cell;
  }

  function interactCell() {
    const cell = actionState.pointerCell ?? hoverCell() ?? facingCell();
    actionState.pointerCell = null;
    return cell;
  }

  function cancelPointerAction() {
    actionState.pointerCell = null;
    actionState.pointerTool = null;
    actionState.pointerPress = null;
  }

  function clearPointer() {
    actionState.mousePosition = null;
    cancelPointerAction();
  }

  function clearGameplayInput() {
    const { keys } = getState();
    keys.clear();
    clearAttackBuffer();
    clearPointer();
  }

  function sameTile(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function say(text, cue = "cue") {
    setMessage(text);
    sound(cue);
  }

  return {
    canReachCell,
    canvasWorldPoint,
    worldCell,
    canvasTile,
    hoverCell,
    facingCell,
    interactCell,
    cancelPointerAction,
    clearPointer,
    clearGameplayInput,
    sameTile,
    say,
  };
}
