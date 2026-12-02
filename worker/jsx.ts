// Tiny JSX runtime that renders straight to an HTML string (no DOM, no React).
// Pages and layouts under worker/ are plain functions that return Html.
// tsconfig.json sets jsxFactory "h" and jsxFragmentFactory "Fragment".

export class Html {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

export type Child = Html | string | number | boolean | null | undefined | Child[];

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
// Script and style bodies are code, and <noscript> holds markup as text: never escape them.
const RAW = new Set(["script", "style", "noscript"]);

const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

function render(child: Child, raw = false): string {
  if (child == null || child === false || child === true) return "";
  if (child instanceof Html) return child.value;
  if (Array.isArray(child)) return child.map((c) => render(c, raw)).join("");
  return raw ? String(child) : escapeText(String(child));
}

type Component<P> = (props: P & { children?: Child }) => Html;

export function h<P>(tag: string | Component<P>, props: (P & Record<string, unknown>) | null, ...children: Child[]): Html {
  if (typeof tag === "function") return tag({ ...(props as P), children });
  let out = "<" + tag;
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    out += value === true ? ` ${name}` : ` ${name}="${escapeAttr(String(value))}"`;
  }
  if (VOID.has(tag)) return new Html(out + ">");
  return new Html(`${out}>${render(children, RAW.has(tag))}</${tag}>`);
}

export function Fragment({ children }: { children?: Child }): Html {
  return new Html(render(children ?? null));
}

/** Inserts trusted markup as is (generated shells, prebuilt snippets). */
export const raw = (markup: string) => new Html(markup);

export function renderDocument(page: Html): string {
  return "<!doctype html>\n" + page.value;
}

declare global {
  namespace JSX {
    type Element = Html;
    interface IntrinsicElements {
      [tag: string]: Record<string, unknown>;
    }
    interface ElementChildrenAttribute {
      children: unknown;
    }
  }
}
