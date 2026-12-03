import { h } from "../jsx";

// Homepage hero: the Vins Code logo with every service growing out of it like tree roots.
// Positions are % of the square .ecosystem box; the logo sits at its centre. Each root is an S-shaped cubic
// from the centre to its service, with two thin side roots. The SVG's viewBox is 0..100, so a root's end
// lands under its badge. home.css grows the roots and pops the badges in; home.ts lights a root on hover.

// `also`: more logos shown overlapped beside the first one (the multi-cloud sandbox)
interface Tool { name: string; icon: string; alt: string; color: string; x: number; y: number; bend: number; ai?: boolean; wide?: boolean; also?: { icon: string; alt: string }[] }

const TOOLS: Tool[] = [
  { name: "GenAI", icon: "genai.svg", alt: "Google Gemini logo", color: "#22d3ee", x: 15, y: 13, bend: 1, ai: true },
  { name: "Docker", icon: "docker.svg", alt: "Docker logo", color: "#2496ed", x: 52, y: 6, bend: -1 },
  { name: "Kubernetes", icon: "kubernetes.svg", alt: "Kubernetes logo", color: "#326ce5", x: 84, y: 15, bend: 1 },
  { name: "Vector AI", icon: "vector.svg", alt: "Qdrant vector database logo", color: "#fb7185", x: 70, y: 31, bend: -1, ai: true },
  { name: "Models", icon: "llm.svg", alt: "Ollama logo", color: "#a78bfa", x: 87, y: 45, bend: 1, ai: true },
  { name: "Python", icon: "python.svg", alt: "Python logo", color: "#ffd43b", x: 75, y: 66, bend: -1, ai: true },
  { name: "Multi-cloud Sandbox", icon: "aws.svg", alt: "AWS logo", color: "#ff7eb6", x: 79, y: 85, bend: 1, wide: true,
    also: [{ icon: "azure.svg", alt: "Microsoft Azure logo" }, { icon: "gcp.svg", alt: "Google Cloud logo" }] },
  { name: "LangChain", icon: "langchain.svg", alt: "LangChain logo", color: "#10b981", x: 56, y: 94, bend: -1, ai: true },
  { name: "Terraform", icon: "terraform.svg", alt: "Terraform logo", color: "#7b42bc", x: 24, y: 87, bend: 1 },
  { name: "Hugging Face", icon: "huggingface.svg", alt: "Hugging Face logo", color: "#ff8ebf", x: 15, y: 67, bend: -1, ai: true },
  { name: "Jenkins", icon: "jenkins.svg", alt: "Jenkins logo", color: "#d33833", x: 13, y: 43, bend: 1 },
  { name: "GitHub", icon: "github.svg", alt: "GitHub logo", color: "#79d9ff", x: 31, y: 29, bend: -1 },
];

type P = { x: number; y: number };
const r1 = (n: number) => Math.round(n * 10) / 10;
const pt = (p: P) => `${r1(p.x)} ${r1(p.y)}`;
const at = (a: P, b: P, c: P, d: P, t: number): P => {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
  };
};

function root(tool: Tool) {
  const a = { x: 50, y: 50 };
  const d = { x: tool.x, y: tool.y };
  const dx = d.x - a.x;
  const dy = d.y - a.y;
  const len = Math.hypot(dx, dy);
  const n = { x: -dy / len, y: dx / len };   // normal: the S-bend swings to one side, then the other
  const b = { x: a.x + dx * 0.3 + n.x * tool.bend * len * 0.22, y: a.y + dy * 0.3 + n.y * tool.bend * len * 0.22 };
  const c = { x: a.x + dx * 0.68 - n.x * tool.bend * len * 0.16, y: a.y + dy * 0.68 - n.y * tool.bend * len * 0.16 };
  const main = `M${pt(a)} C${pt(b)} ${pt(c)} ${pt(d)}`;
  // Two side roots leave the main one at 45% and 72%, on opposite sides, angled outwards
  const branches = [0.45, 0.72].map((t, i) => {
    const p = at(a, b, c, d, t);
    const q = at(a, b, c, d, t + 0.02);
    const tl = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const tan = { x: (q.x - p.x) / tl, y: (q.y - p.y) / tl };
    const side = (i ? -1 : 1) * tool.bend;
    const ang = (side * 42 * Math.PI) / 180;
    const dir = { x: tan.x * Math.cos(ang) - tan.y * Math.sin(ang), y: tan.x * Math.sin(ang) + tan.y * Math.cos(ang) };
    const bl = len * (i ? 0.12 : 0.17);
    const end = { x: p.x + dir.x * bl, y: p.y + dir.y * bl };
    const mid = { x: p.x + dir.x * bl * 0.5 + tan.x * bl * 0.25, y: p.y + dir.y * bl * 0.5 + tan.y * bl * 0.25 };
    return { d: `M${pt(p)} Q${pt(mid)} ${pt(end)}`, end };
  });
  return { main, branches };
}

export const HeroRoots = () => (
  <div class="ecosystem" role="img" aria-label="Vins Code at the root of DevOps, a multi-cloud sandbox (AWS, Azure, Google Cloud), LLM and generative AI technologies">
    <svg class="roots" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id="root-ink" gradientUnits="userSpaceOnUse" cx="50" cy="50" r="52">
          <stop offset="0" stop-color="#64d3ff" />
          <stop offset="0.55" stop-color="#a9b8ff" />
          <stop offset="1" stop-color="#ff7eb6" />
        </radialGradient>
      </defs>
      {TOOLS.map((tool, i) => {
        const { main, branches } = root(tool);
        return (
          <g class="root" data-root={i} style={`--i:${i}`}>
            <path class="root-line" d={main} pathLength="1" />
            <path class="root-trunk" d={main} pathLength="1" />
            {branches.map((branch) => <path class="root-branch" d={branch.d} pathLength="1" />)}
            {branches.map((branch) => <circle class="root-tip" cx={r1(branch.end.x)} cy={r1(branch.end.y)} r="0.55" />)}
            <path class="root-sap" d={main} pathLength="1" />
          </g>
        );
      })}
    </svg>
    <div class="logo-wrap">
      <img src="/assets/vins-code-logo.png" alt="" />
    </div>
    {TOOLS.map((tool, i) => (
      <div class="root-node" data-root={i} style={`--x:${tool.x}%;--y:${tool.y}%;--i:${i}`} aria-hidden="true">
        <div class={tool.ai ? "tool-badge ai" : "tool-badge"} style={`--tool:${tool.color}`}>
          <span class="tool-mark">
            <img class={tool.wide ? "logo-wide" : undefined} src={`/assets/tools/${tool.icon}`} alt={tool.alt} />
          </span>
          {tool.also?.map((more) => (
            <span class="tool-mark tool-mark-also">
              <img src={`/assets/tools/${more.icon}`} alt={more.alt} />
            </span>
          ))}
          <span class="tool-name">{tool.name}</span>
        </div>
      </div>
    ))}
  </div>
);
