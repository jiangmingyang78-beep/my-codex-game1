// Full document reader: rendered Markdown, outline, and in-text highlights.
import { blobUrl, fmt, h } from "./dom.js";
import { renderMarkdown } from "./markdown.js";

function highlight(root, term) {
  if (!term) return null;
  const low = term.toLowerCase();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.data.toLowerCase().includes(low)) hits.push(n);
  for (const node of hits.slice(0, 200)) {
    const parts = [];
    let rest = node.data;
    for (let at = rest.toLowerCase().indexOf(low); at >= 0; at = rest.toLowerCase().indexOf(low)) {
      parts.push(rest.slice(0, at), h("mark", {}, rest.slice(at, at + term.length)));
      rest = rest.slice(at + term.length);
    }
    node.replaceWith(...parts, rest);
  }
  return root.querySelector("mark");
}

export function createReader(el, app) {
  const article = el.querySelector("article");
  const outline = el.querySelector("nav");
  const meta = el.querySelector("header");
  el.querySelector("[data-close]").addEventListener("click", () => app.closeDoc());
  el.addEventListener("click", (e) => {
    if (e.target === el) app.closeDoc();
  });
  article.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-doc], a[data-anchor]");
    if (!a) return;
    e.preventDefault();
    if (a.dataset.anchor) article.querySelector(`#h-${CSS.escape(a.dataset.anchor)}`)?.scrollIntoView({ behavior: "smooth" });
    else if (app.doc(a.dataset.doc)) app.openDoc(a.dataset.doc);
    else window.open(blobUrl(app.knowledge.repo.fullName, a.dataset.doc), "_blank", "noopener");
  });

  return {
    open(doc, term) {
      const body = app.body(doc.body);
      meta.replaceChildren(
        h("p", { class: "kicker", style: `color:${body.cfg.color ?? "#ffc35a"}` }, `${body.cfg.name ?? "Sun"} · ${body.cfg.domain}`),
        h("h1", {}, doc.title),
        h("p", { class: "muted" }, h("code", {}, doc.path), ` · ${fmt(doc.lines)} lines · ${fmt(doc.touches)} commits · `,
          h("a", { href: blobUrl(app.knowledge.repo.fullName, doc.path), target: "_blank", rel: "noopener noreferrer" }, "GitHub")),
      );
      article.innerHTML = renderMarkdown(doc.text, doc.path);
      outline.replaceChildren(
        h("h4", {}, "Contents"),
        ...[...article.querySelectorAll("h1,h2,h3")].map((hd) =>
          h("button", { class: `o${hd.tagName[1]}`, onclick: () => hd.scrollIntoView({ behavior: "smooth" }) }, hd.textContent)),
      );
      el.hidden = false;
      article.scrollTop = 0;
      const first = highlight(article, term);
      if (first) first.scrollIntoView({ block: "center" });
    },
    close() {
      el.hidden = true;
    },
    get isOpen() {
      return !el.hidden;
    },
  };
}
