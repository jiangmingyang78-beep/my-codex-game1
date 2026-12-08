// Tiny DOM builder. Text always goes through textContent, never innerHTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

export const fmt = (n) => (n == null ? "–" : Number(n).toLocaleString("en-US"));
export const day = (iso) => (iso ? iso.slice(0, 10) : "–");
export const blobUrl = (repo, path) => `https://github.com/${repo}/blob/main/${path.split("/").map(encodeURIComponent).join("/")}`;
