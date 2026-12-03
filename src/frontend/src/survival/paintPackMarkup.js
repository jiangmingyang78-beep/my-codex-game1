const renderedMarkup = new WeakMap();

export function paintPackMarkup(container, html) {
  if (renderedMarkup.get(container) === html) return;
  container.innerHTML = html;
  renderedMarkup.set(container, html);
}
