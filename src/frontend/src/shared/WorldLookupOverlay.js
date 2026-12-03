export function createWorldLookupOverlay(parent, { pick, read, enabled }) {
  const card = document.createElement("aside");
  card.className = "world-lookup";
  card.hidden = true;
  card.setAttribute("aria-label", "World details");
  card.innerHTML =
    '<header><h2></h2><button type="button" aria-label="Close world details">×</button></header><dl></dl>';
  parent.append(card);
  const heading = card.querySelector("h2");
  const fields = card.querySelector("dl");
  let target = null;
  let signature = "";
  let nextRefresh = 0;

  function close() {
    target = null;
    signature = "";
    card.hidden = true;
  }

  function update(now) {
    if (!target) return;
    if (!enabled()) {
      close();
      return;
    }
    if (now < nextRefresh) return;
    nextRefresh = now + 250;
    const model = read(target);
    if (!model) {
      close();
      return;
    }
    const next = JSON.stringify(model);
    if (next === signature) return;
    signature = next;
    heading.textContent = model.title;
    fields.replaceChildren();
    for (const [label, value] of model.rows) {
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = label;
      description.textContent = value;
      fields.append(term, description);
    }
    card.hidden = false;
  }

  function keys(event) {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    if (event.code === "Escape" && target) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    } else if (
      event.code === "F1" &&
      enabled() &&
      !document.querySelector("dialog[open]")
    ) {
      event.preventDefault();
      if (event.repeat) return;
      const next = pick();
      if (!next || target?.key === next.key) close();
      else {
        target = next;
        nextRefresh = 0;
        update(performance.now());
      }
    }
  }
  card.querySelector("button").addEventListener("click", close);
  window.addEventListener("keydown", keys, true);
  return {
    update,
    destroy() {
      window.removeEventListener("keydown", keys, true);
      card.remove();
    },
  };
}
