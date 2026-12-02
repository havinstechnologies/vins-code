// Renders a synced Jupyter notebook (see github-notes.js) inside the Notes dialog:
// markdown cells as formatted text, code cells highlighted with a Copy button, and their saved outputs.
// Everything is built from text nodes, so notebook content can never inject HTML.
import { h, safeHttpUrl } from "./notes-shared.js";

// Inline markdown: `code`, **bold**, *italic*, [label](https://link).
function inline(parent, text) {
  const re = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\s][^*\n]*\*)|(\[[^\]\n]+\]\([^)\s]+\))/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    parent.append(text.slice(last, m.index));
    const t = m[0];
    if (m[1]) parent.append(h("code", "", t.slice(1, -1)));
    else if (m[2]) parent.append(h("strong", "", t.slice(2, -2)));
    else if (m[3]) parent.append(h("em", "", t.slice(1, -1)));
    else {
      const [, label, href] = t.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const url = safeHttpUrl(href);
      if (url) { const a = h("a", "nt-inline-link", label); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; parent.append(a); }
      else parent.append(label);
    }
    last = m.index + t.length;
  }
  parent.append(text.slice(last));
  return parent;
}

function markdown(text) {
  const box = h("div", "nb-md");
  const lines = text.replace(/\r/g, "").split("\n");
  let para = [], list = null;
  const flush = () => {
    if (para.length) { box.append(inline(h("p"), para.join(" "))); para = []; }
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      flush();
      const code = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      box.append(codeBlock(code.join("\n")));
      continue;
    }
    const head = line.match(/^(#{1,6})\s+(.*)$/);
    const item = line.match(/^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/);
    if (head) { flush(); box.append(inline(h(`h${Math.min(6, head[1].length + 1)}`, "nb-h"), head[2].replace(/\s*#+\s*$/, ""))); }
    else if (item) {
      para.length && flush();
      const tag = item[1] ? "ol" : "ul";
      if (!list || list.tagName.toLowerCase() !== tag) { list = h(tag); box.append(list); }
      list.append(inline(h("li"), item[2]));
    } else if (!line.trim()) flush();
    else { list = null; para.push(line.trim()); }
  }
  flush();
  return box;
}

// Python highlighting with the shared tk-* colour classes.
const PY = /(#[^\n]*)|([rRbBfF]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|\b(False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b|\b(\d+(?:\.\d+)?)\b/g;
function highlight(target, src) {
  let last = 0;
  for (const m of src.matchAll(PY)) {
    target.append(src.slice(last, m.index));
    target.append(h("span", m[1] ? "tk-com" : m[2] ? "tk-str" : m[3] ? (/^(True|False|None)$/.test(m[3]) ? "tk-lit" : "tk-kw") : "tk-num", m[0]));
    last = m.index + m[0].length;
  }
  target.append(src.slice(last));
}

function codeBlock(src) {
  const wrap = h("div", "nb-code");
  const pre = h("pre");
  const code = h("code");
  highlight(code, src);
  pre.append(code);
  const copy = h("button", "nb-copy", "Copy");
  copy.type = "button";
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(src); copy.textContent = "Copied"; }
    catch { copy.textContent = "Select and copy"; }
    setTimeout(() => (copy.textContent = "Copy"), 1500);
  });
  wrap.append(copy, pre);
  return wrap;
}

export function renderNotebook(target, notebook) {
  target.replaceChildren();
  let n = 0;
  for (const cell of notebook.cells) {
    if (cell.t === "md") { target.append(markdown(cell.text)); continue; }
    n += 1;
    const box = h("section", "nb-cell");
    box.append(h("span", "nb-in", `In [${n}]`), codeBlock(cell.src));
    if (cell.out.length) {
      const out = h("pre", "nb-out");
      out.setAttribute("aria-label", "Output");
      for (const o of cell.out) out.append(h("span", o.s === "err" ? "nb-err" : "", o.text.endsWith("\n") ? o.text : `${o.text}\n`));
      box.append(out);
    }
    target.append(box);
  }
}

// Plain text of a notebook, used for the card excerpt and search.
export const notebookText = (notebook) => notebook.cells.map((c) => (c.t === "md" ? c.text.replace(/[#*`>]/g, "") : c.src)).join("\n\n");
