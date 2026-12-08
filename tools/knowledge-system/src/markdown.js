// Small Markdown renderer for the reader. All text is HTML-escaped before
// inline markup is applied, and links are limited to http(s) and repo paths.
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const slugify = (text) =>
  text.toLowerCase().replace(/[`*_]/g, "").trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

/** Resolves a relative link against the folder of the document that contains it. */
export function resolvePath(from, href) {
  const parts = from.split("/").slice(0, -1);
  for (const seg of href.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
}

function link(text, href, from) {
  if (/^https?:\/\//.test(href)) return `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  if (href.startsWith("#")) return `<a href="#" data-anchor="${slugify(href.slice(1))}">${text}</a>`;
  if (/^[\w./\-一-鿿]+(#[\w-]*)?$/.test(href)) {
    const path = resolvePath(from, href.replace(/#.*$/, ""));
    return `<a href="#" data-doc="${path}">${text}</a>`;
  }
  return text;
}

function inline(raw, from) {
  const codes = [];
  let s = escapeHtml(raw).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, h) => link(t, h.replace(/&amp;/g, "&"), from))
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/~~([^~]+)~~/g, "<del>$1</del>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, k) => `<code>${codes[k]}</code>`);
}

const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/** Renders Markdown text to HTML. `from` is the document path, used to resolve relative links. */
export function renderMarkdown(text, from = "") {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  const used = new Map();
  let k = 0;
  const para = [];
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(" "), from)}</p>`);
    para.length = 0;
  };
  while (k < lines.length) {
    const line = lines[k];
    const fence = /^\s*(```|~~~)\s*([\w-]*)/.exec(line);
    if (fence) {
      flush();
      const body = [];
      for (k++; k < lines.length && !lines[k].trim().startsWith(fence[1]); k++) body.push(lines[k]);
      out.push(`<pre data-lang="${fence[2]}"><code>${escapeHtml(body.join("\n"))}</code></pre>`);
      k++;
      continue;
    }
    const h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      flush();
      const base = slugify(h[2]) || "section";
      const n = used.get(base) ?? 0;
      used.set(base, n + 1);
      out.push(`<h${h[1].length} id="h-${n ? `${base}-${n}` : base}">${inline(h[2], from)}</h${h[1].length}>`);
    } else if (/^\s*([-*_])\s*\1\s*\1[\s\1]*$/.test(line)) {
      flush();
      out.push("<hr>");
    } else if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?\s*:?-{2,}/.test(lines[k + 1] ?? "")) {
      flush();
      const head = cells(line).map((c) => `<th>${inline(c, from)}</th>`).join("");
      const rows = [];
      for (k += 2; k < lines.length && /^\s*\|/.test(lines[k]); k++)
        rows.push(`<tr>${cells(lines[k]).map((c) => `<td>${inline(c, from)}</td>`).join("")}</tr>`);
      out.push(`<div class="table"><table><thead><tr>${head}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`);
      continue;
    } else if (/^\s*>/.test(line)) {
      flush();
      const quote = [];
      for (; k < lines.length && /^\s*>/.test(lines[k]); k++) quote.push(lines[k].replace(/^\s*>\s?/, ""));
      out.push(`<blockquote>${renderMarkdown(quote.join("\n"), from)}</blockquote>`);
      continue;
    } else if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      flush();
      const ordered = /^\s*\d/.test(line);
      const items = [];
      for (; k < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[k]); k++) {
        const depth = Math.min(3, Math.floor(/^\s*/.exec(lines[k])[0].length / 2));
        const body = lines[k].replace(/^\s*([-*+]|\d+[.)])\s+/, "");
        const task = /^\[([ xX])\]\s+/.exec(body);
        const mark = task ? `<input type="checkbox" disabled${task[1] === " " ? "" : " checked"}> ` : "";
        items.push(`<li style="margin-left:${depth * 1.2}em">${mark}${inline(task ? body.slice(task[0].length) : body, from)}</li>`);
      }
      out.push(ordered ? `<ol>${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`);
      continue;
    } else if (!line.trim()) flush();
    else para.push(line.trim());
    k++;
  }
  flush();
  return out.join("\n");
}
