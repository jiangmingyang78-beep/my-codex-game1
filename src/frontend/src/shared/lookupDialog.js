let nextLookupHeading = 0;
const noExtraRows = () => [];

export function bindItemLookup({
  index,
  extraRows = noExtraRows,
  name,
  allowed = () => true,
  beforeOpen = () => {},
}) {
  const dialog = document.createElement("dialog");
  dialog.className = "item-lookup";
  dialog.setAttribute("aria-label", "Item lookup");
  dialog.innerHTML =
    '<header><button type="button" data-back>Back</button><button type="button" data-close aria-label="Close item lookup">×</button></header><h2></h2><div class="lookup-tabs"><button type="button" data-mode="sources">How to obtain · R</button><button type="button" data-mode="uses">Uses · U</button></div><ul></ul>';
  const heading = dialog.querySelector("h2");
  heading.id = `item-lookup-heading-${++nextLookupHeading}`;
  dialog.setAttribute("aria-describedby", heading.id);
  document.body.append(dialog);
  const stack = [];
  let cursorX = -1;
  let cursorY = -1;
  let opener = null;

  function paint() {
    const { id, mode } = stack.at(-1);
    heading.textContent = name(id);
    dialog.querySelector("[data-back]").disabled = stack.length < 2;
    for (const tab of dialog.querySelectorAll("[data-mode]")) {
      tab.setAttribute("aria-pressed", String(tab.dataset.mode === mode));
    }
    const list = dialog.querySelector("ul");
    list.replaceChildren();
    const rows = [...index.get(id, mode), ...extraRows(id, mode)];
    if (!rows.length) {
      const li = document.createElement("li");
      li.textContent = "No entries in the current catalog.";
      list.append(li);
    }
    for (const row of rows) {
      const li = document.createElement("li");
      const heading = document.createElement("strong");
      heading.textContent = [
        row.kind,
        row.label,
        row.amount === undefined
          ? ""
          : row.kind === "Fuel"
            ? `+${row.amount} fuel`
            : row.maxAmount > row.amount
              ? `×${row.amount}–${row.maxAmount}`
              : `×${row.amount}`,
        row.chance === undefined
          ? ""
          : `${Number((row.chance * 100).toFixed(2))}%`,
      ]
        .filter(Boolean)
        .join(" · ");
      li.append(heading);
      if (row.items?.length) {
        const related = document.createElement("div");
        related.className = "lookup-links";
        related.append(row.tone === "cost" ? "Requires " : "Yields ");
        for (const item of row.items) {
          const button = document.createElement("button");
          button.type = "button";
          button.dataset.related = item.id;
          button.dataset.lookupItem = item.id;
          button.textContent = `${name(item.id)} ×${item.count}`;
          related.append(button);
        }
        li.append(related);
      }
      list.append(li);
    }
  }

  dialog.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-close")) dismiss();
    else if (button.hasAttribute("data-back") && stack.length > 1) stack.pop();
    else if (button.dataset.mode) {
      const current = stack.at(-1);
      if (extraRows === noExtraRows && current.mode === button.dataset.mode)
        return;
      current.mode = button.dataset.mode;
    } else if (button.dataset.related)
      stack.push({ id: button.dataset.related, mode: stack.at(-1).mode });
    if (!dialog.open) return;
    paint();
    if (!button.isConnected || button.disabled)
      dialog.querySelector('[aria-pressed="true"]').focus();
  });
  dialog.addEventListener("keydown", (event) => {
    if (dialog.open) event.stopPropagation();
  });
  function restoreFocus() {
    if (dialog.open) return;
    const active = document.activeElement;
    if (dialog.contains(active)) active.blur();
    opener?.focus({ preventScroll: true });
    opener = null;
  }

  dialog.addEventListener("close", restoreFocus);

  function dismiss() {
    dialog.close();
    restoreFocus();
  }

  function open(id, mode, trigger = document.activeElement) {
    opener = trigger;
    stack.length = 0;
    stack.push({ id, mode });
    paint();
    beforeOpen();
    dialog.showModal();
    dialog
      .querySelector('[aria-pressed="true"]')
      .focus({ preventScroll: true });
  }

  function openFromButton(event) {
    const button = event.target.closest?.("[data-lookup-trigger]");
    const id = button?.closest("[data-lookup-item]")?.dataset.lookupItem;
    if (!id || button.disabled || dialog.open || !allowed()) return;
    event.preventDefault();
    event.stopPropagation();
    open(id, "sources", button);
  }

  document.addEventListener("click", openFromButton, true);
  function track(event) {
    cursorX = event.clientX;
    cursorY = event.clientY;
  }
  document.addEventListener("pointerover", track);
  document.addEventListener("pointermove", track);
  function keydown(event) {
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    if (event.key === "Escape" && dialog.open) {
      event.preventDefault();
      event.stopImmediatePropagation();
      dismiss();
      return;
    }
    const mode =
      event.code === "KeyR" ? "sources" : event.code === "KeyU" ? "uses" : null;
    if (
      !mode ||
      event.target.matches?.("input,textarea,select,[contenteditable]")
    )
      return;
    const id = dialog.open
      ? (event.target.closest?.("[data-related]")?.dataset.related ??
        stack.at(-1).id)
      : (event.target.closest?.("[data-lookup-item]")?.dataset.lookupItem ??
        document
          .elementFromPoint(cursorX, cursorY)
          ?.closest("[data-lookup-item]")?.dataset.lookupItem);
    if (!id || (!dialog.open && !allowed())) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (!dialog.open) {
      open(id, mode);
    } else {
      const current = stack.at(-1);
      if (current.id !== id) {
        stack.push({ id, mode });
        paint();
      } else if (current.mode !== mode || extraRows !== noExtraRows) {
        current.mode = mode;
        paint();
      }
      dialog.querySelector('[aria-pressed="true"]').focus();
    }
  }
  window.addEventListener("keydown", keydown, true);
  return () => {
    window.removeEventListener("keydown", keydown, true);
    document.removeEventListener("click", openFromButton, true);
    document.removeEventListener("pointerover", track);
    document.removeEventListener("pointermove", track);
    dialog.remove();
  };
}
