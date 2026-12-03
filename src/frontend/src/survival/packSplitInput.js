export const packCell = (element) => element?.closest?.("[data-pack-cell]");

export function bindPackSplitInput({ pack, sourceFor, canVisit, applySplit }) {
  let drag = null;

  function visit(button) {
    if (!button) return;
    const index = Number(button.dataset.packCell);
    if (!canVisit(drag.source, index)) return;
    drag.cells.add(index);
    button.classList.add("pack-drag-target");
  }

  pack.addEventListener("contextmenu", (event) => event.preventDefault());
  pack.addEventListener("pointerdown", (event) => {
    const button = packCell(event.target);
    if (event.button !== 2 || !button) return;
    const source = sourceFor(Number(button.dataset.packCell));
    if (source === null) return;
    event.preventDefault();
    drag = { pointer: event.pointerId, source, cells: new Set() };
    visit(button);
  });
  window.addEventListener("pointermove", (event) => {
    if (drag?.pointer === event.pointerId && event.buttons & 2)
      visit(packCell(event.target));
  });
  function finish(pointer, commit) {
    if (drag?.pointer !== pointer) return;
    const { source, cells } = drag;
    drag = null;
    if (commit && applySplit(source, cells)) return;
    for (const i of cells)
      pack.children[i]?.classList.remove("pack-drag-target");
  }
  window.addEventListener("pointerup", (event) =>
    finish(event.pointerId, event.button === 2),
  );
  window.addEventListener("pointercancel", (event) =>
    finish(event.pointerId, false),
  );
  window.addEventListener("blur", () => {
    if (drag) finish(drag.pointer, false);
  });
}
