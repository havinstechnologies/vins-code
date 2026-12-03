import { h } from "../jsx";

export default () => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="description" content="Vins Code develops engineers for Generative AI, Agentic AI, cloud, DevOps, and Forward Deployed Engineering—from idea to production." />
      <meta name="theme-color" content="#000000" />
      <link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon.png" />
      <link rel="shortcut icon" type="image/png" href="/assets/favicon.png" />
      <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
      <title>Vins Code — Building the Next Generation of AI Engineers</title>
      <link rel="stylesheet" href="/home.css" />
      <link rel="stylesheet" href="/assets/ui.css" />
      <script src="/assets/glass.js" defer></script>
    </head>
    <body>
      <a class="skip-link" href="#top">Skip to content</a>
      <div class="noise" aria-hidden="true"></div>
      <div class="pointer-glow" aria-hidden="true"></div>
      <header id="site-header">
        <div class="scroll-progress" aria-hidden="true">
          <span></span>
        </div>
        <nav class="container" aria-label="Main navigation">
          <a class="brand" href="#top" aria-label="Vins Code home">
            <img src="/assets/vins-code-logo.png" alt="Vins Code logo" />
            {" "}
            <span>Vins <span>Code</span></span>
          </a>
          <div class="nav-links">
            <a href="#mission">Mission</a>
            {" "}
            <a href="#focus">Focus areas</a>
            {" "}
            <a href="#architecture">Architecture</a>
            {" "}
            <a href="#method">Our method</a>
            {" "}
            <a class="nav-cta" href="/login/">Start learning <span aria-hidden="true">→</span></a>
          </div>
          <button class="nav-toggle" type="button" aria-label="Open navigation" aria-controls="mobile-menu" aria-expanded="false">
            <span class="nav-toggle-lines" aria-hidden="true"></span>
          </button>
        </nav>
        <div class="mobile-menu" id="mobile-menu" hidden>
          <div class="container mobile-menu-inner">
            <a href="#mission">Mission</a>
            {" "}
            <a href="#focus">Focus areas</a>
            {" "}
            <a href="#architecture">AI architecture</a>
            {" "}
            <a href="#stack">Technology stack</a>
            {" "}
            <a href="#method">Our method</a>
            {" "}
            <a class="mobile-cta" href="/login/">Start learning</a>
          </div>
        </div>
      </header>
      <main id="top">
        <section class="hero" id="home">
          <div class="hero-motion" aria-hidden="true">
            <span class="hero-aurora hero-aurora-one"></span>
            {" "}
            <span class="hero-aurora hero-aurora-two"></span>
            {" "}
            <span class="hero-aurora hero-aurora-three"></span>
            {" "}
            <span class="hero-motion-grid"></span>
            {" "}
            <span class="hero-beam"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:9%;--particle-y:29%;--particle-duration:7.2s;--particle-delay:-2s;--particle-color:#7ad9ff"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:22%;--particle-y:76%;--particle-duration:8.5s;--particle-delay:-5s;--particle-size:2px;--particle-color:#ff7eb6"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:47%;--particle-y:18%;--particle-duration:6.8s;--particle-delay:-3.4s;--particle-color:#22d3ee"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:63%;--particle-y:82%;--particle-duration:9s;--particle-delay:-6s;--particle-size:4px;--particle-color:#64d3ff"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:79%;--particle-y:24%;--particle-duration:7.8s;--particle-delay:-1.3s;--particle-size:2px;--particle-color:#ffb3d4"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:92%;--particle-y:66%;--particle-duration:8.2s;--particle-delay:-4.7s;--particle-color:#22d3ee"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:14%;--particle-y:54%;--particle-duration:6.4s;--particle-delay:-3.1s;--particle-size:5px;--particle-color:#64d3ff"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:34%;--particle-y:38%;--particle-duration:7.1s;--particle-delay:-5.8s;--particle-color:#ffb2d3"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:55%;--particle-y:69%;--particle-duration:5.9s;--particle-delay:-1.9s;--particle-size:3px;--particle-color:#22d3ee"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:71%;--particle-y:44%;--particle-duration:6.7s;--particle-delay:-4.2s;--particle-size:5px;--particle-color:#a78bfa"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:85%;--particle-y:78%;--particle-duration:7.5s;--particle-delay:-2.6s;--particle-color:#7ad9ff"></span>
            {" "}
            <span class="hero-particle" style="--particle-x:96%;--particle-y:35%;--particle-duration:6.2s;--particle-delay:-5.1s;--particle-size:3px;--particle-color:#22d3ee"></span>
          </div>
          <div class="container hero-grid">
            <div class="hero-content">
              <span class="eyebrow">Generative AI • Agentic AI • FDE</span>
              <h1>Building the engineers <span class="accent">behind the next generation of AI.</span></h1>
              <p class="hero-copy"><strong>Vins Code bridges the gap between learning AI concepts and building real-world intelligent systems.</strong> Develop the engineering judgment to take solutions from idea to prototype to production.</p>
              <div class="actions">
                <a class="button-primary" href="#focus">
                  <span class="button-label">Explore the ecosystem</span>
                  {" "}
                  <span aria-hidden="true">↗</span>
                </a>
                {" "}
                <a class="button-secondary" href="#method">How we build <span aria-hidden="true">↓</span></a>
              </div>
              <div class="trust" aria-label="Vins Code engineering focus">
                <div class="avatar-stack" aria-hidden="true">
                  <span>GEN</span>
                  <span>AGT</span>
                  <span>FDE</span>
                </div>
                <div><strong>Idea → Prototype → Production</strong><br />Engineering intelligence for the real world.</div>
              </div>
            </div>
            <div class="visual">
              <div class="ecosystem" role="img" aria-label="Vins Code surrounded by an animated ecosystem of DevOps, cloud, LLM, and generative AI technologies">
                <div class="ecosystem-scanner" aria-hidden="true"></div>
                <div class="orbit-ring orbit-outer" aria-hidden="true">
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge" style="--tool:#2496ed">
                        <span class="tool-mark">
                          <img src="/assets/tools/docker.svg" alt="Docker logo" />
                        </span>
                        <span class="tool-name">Docker</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge" style="--tool:#326ce5">
                        <span class="tool-mark">
                          <img src="/assets/tools/kubernetes.svg" alt="Kubernetes logo" />
                        </span>
                        <span class="tool-name">Kubernetes</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge" style="--tool:#ff7eb6">
                        <span class="tool-mark">
                          <img class="logo-wide" src="/assets/tools/aws.svg" alt="AWS logo" />
                        </span>
                        <span class="tool-name">Cloud</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge" style="--tool:#7b42bc">
                        <span class="tool-mark">
                          <img src="/assets/tools/terraform.svg" alt="Terraform logo" />
                        </span>
                        <span class="tool-name">Terraform</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge" style="--tool:#79d9ff">
                        <span class="tool-mark">
                          <img src="/assets/tools/github.svg" alt="GitHub logo" />
                        </span>
                        <span class="tool-name">GitHub</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge" style="--tool:#d33833">
                        <span class="tool-mark">
                          <img src="/assets/tools/jenkins.svg" alt="Jenkins logo" />
                        </span>
                        <span class="tool-name">Jenkins</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="orbit-ring orbit-inner" aria-hidden="true">
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge ai" style="--tool:#22d3ee">
                        <span class="tool-mark">
                          <img src="/assets/tools/genai.svg" alt="Google Gemini logo" />
                        </span>
                        <span class="tool-name">GenAI</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge ai" style="--tool:#a78bfa">
                        <span class="tool-mark">
                          <img src="/assets/tools/llm.svg" alt="Ollama logo" />
                        </span>
                        <span class="tool-name">Models</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge ai" style="--tool:#ffd43b">
                        <span class="tool-mark">
                          <img src="/assets/tools/python.svg" alt="Python logo" />
                        </span>
                        <span class="tool-name">Python</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge ai" style="--tool:#10b981">
                        <span class="tool-mark">
                          <img src="/assets/tools/langchain.svg" alt="LangChain logo" />
                        </span>
                        <span class="tool-name">LangChain</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge ai" style="--tool:#ff8ebf">
                        <span class="tool-mark">
                          <img src="/assets/tools/huggingface.svg" alt="Hugging Face logo" />
                        </span>
                        <span class="tool-name">Hugging Face</span>
                      </div>
                    </div>
                  </div>
                  <div class="tool-slot">
                    <div class="tool-face">
                      <div class="tool-badge ai" style="--tool:#fb7185">
                        <span class="tool-mark">
                          <img src="/assets/tools/vector.svg" alt="Qdrant vector database logo" />
                        </span>
                        <span class="tool-name">Vector AI</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="logo-wrap">
                  <img src="/assets/vins-code-logo.png" alt="Vins Code — Learn, Practice, Deploy" />
                </div>
                <div class="ecosystem-legend" aria-hidden="true">
                  <span class="legend-status"><span class="status-dot"></span>Live</span>
                  <span class="legend-key">DevOps</span>
                  <span class="legend-key ai-key">GenAI</span>
                </div>
              </div>
              <div class="hero-signal hero-signal-one" aria-hidden="true">
                <strong>Models online</strong>
                <span>Inference ready</span>
              </div>
              <div class="hero-signal hero-signal-two" aria-hidden="true">
                <strong>Agents active</strong>
                <span>Tools connected</span>
              </div>
              <div class="hero-signal hero-signal-three" aria-hidden="true">
                <strong>Cloud healthy</strong>
                <span>Deploy ready</span>
              </div>
            </div>
          </div>
          <a class="hero-scroll-cue" href="#mission">
            <span>Explore</span>
            <i aria-hidden="true"></i>
          </a>
        </section>
        <section class="strip" aria-label="Vins Code core disciplines">
          <div class="container strip-inner">
            <a class="strip-item" href="#generative-ai">
              <span class="strip-number">01</span>
              <div class="strip-label">
                <strong>Generative AI</strong>
                <span>Engineer reliable AI applications</span>
              </div>
            </a>
            {" "}
            <a class="strip-item" href="#agentic-ai">
              <span class="strip-number">02</span>
              <div class="strip-label">
                <strong>Agentic AI</strong>
                <span>Build systems that reason and act</span>
              </div>
            </a>
            {" "}
            <a class="strip-item" href="#fde">
              <span class="strip-number">03</span>
              <div class="strip-label">
                <strong>Forward Deployed Engineering</strong>
                <span>Take intelligence into production</span>
              </div>
            </a>
          </div>
        </section>
        <section class="section" id="mission">
          <div class="container mission-grid">
            <div>
              <span class="section-kicker">Our mission</span>
              <h2 class="mission-statement">Bridge the gap between <strong>knowing AI</strong> and engineering intelligent systems that work in the real world.</h2>
            </div>
            <div class="mission-panel">
              <h3>Engineers who can own the full solution</h3>
              <p>We develop the ability to understand business problems, design intelligent solutions, build production-ready applications, integrate with enterprise systems, and continuously improve what ships.</p>
              <div class="capability-cloud" aria-label="Core engineering capabilities">
                <span class="capability">Business problem discovery</span>
                <span class="capability">AI architecture</span>
                <span class="capability">Production software</span>
                <span class="capability">Cloud integration</span>
                <span class="capability">Security</span>
                <span class="capability">Evaluation</span>
                <span class="capability">Observability</span>
                <span class="capability">Customer outcomes</span>
              </div>
            </div>
          </div>
        </section>
        <section class="metrics" aria-labelledby="metrics-title">
          <div class="container">
            <h2 id="metrics-title" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0">Vins Code engineering model</h2>
            <div class="metrics-grid">
              <article class="metric-card">
                <div class="metric-value">
                  <span data-count="3" data-pad="true">03</span>
                  <sup>CORE</sup>
                </div>
                <strong>Engineering disciplines</strong>
                <p>Generative AI, Agentic AI, and FDE working as one system.</p>
              </article>
              <article class="metric-card">
                <div class="metric-value">
                  <span data-count="9" data-pad="true">09</span>
                  <sup>STAGES</sup>
                </div>
                <strong>Production lifecycle</strong>
                <p>From problem discovery and architecture to monitoring in production.</p>
              </article>
              <article class="metric-card">
                <div class="metric-value">
                  <span data-count="12">12</span>
                  <sup>TOOLS</sup>
                </div>
                <strong>Modern technology stack</strong>
                <p>Cloud, containers, models, retrieval, automation, and observability.</p>
              </article>
              <article class="metric-card">
                <div class="metric-value">
                  <span data-count="1" data-pad="true">01</span>
                  <sup>GOAL</sup>
                </div>
                <strong>Real engineering outcomes</strong>
                <p>Build reliable intelligent systems that work beyond the demo.</p>
              </article>
            </div>
          </div>
        </section>
        <section class="section section-dark" id="focus">
          <div class="container">
            <div class="pillars-head">
              <div>
                <span class="section-kicker">Three engineering pillars</span>
                <h2 class="section-heading">From intelligent applications to <span class="gradient-text">real-world outcomes.</span></h2>
              </div>
              <p class="pillars-note">We teach durable architecture and engineering principles—not dependence on a single tool or framework.</p>
            </div>
            <div class="pillar-grid">
              <article class="pillar-card" id="generative-ai">
                <div class="pillar-top">
                  <div class="pillar-symbol">GEN</div>
                  <span class="pillar-number">PILLAR 01</span>
                </div>
                <h3>Generative AI</h3>
                <p>Build reliable AI-powered applications that can work with information, content, code, and users—not just impressive demos.</p>
                <ul class="skill-list">
                  <li>Large Language Models</li>
                  <li>Prompt &amp; Context Engineering</li>
                  <li>Embeddings &amp; Vector Databases</li>
                  <li>Retrieval-Augmented Generation</li>
                  <li>LLM APIs &amp; Model Integration</li>
                  <li>Evaluation &amp; Optimization</li>
                  <li>AI Application Development</li>
                  <li>Responsible AI &amp; Security</li>
                  <li>Cloud-based AI Deployment</li>
                </ul>
              </article>
              <article class="pillar-card agent" id="agentic-ai">
                <div class="pillar-top">
                  <div class="pillar-symbol">AGT</div>
                  <span class="pillar-number">PILLAR 02</span>
                </div>
                <h3>Agentic AI</h3>
                <p>Engineer AI systems that reason through tasks, use tools, maintain context, and execute multi-step workflows with human oversight.</p>
                <ul class="skill-list">
                  <li>AI Agents &amp; Tool Calling</li>
                  <li>Agent Workflows</li>
                  <li>RAG-based Agents</li>
                  <li>Memory &amp; Context Management</li>
                  <li>Multi-Agent Systems</li>
                  <li>Agent Orchestration</li>
                  <li>Human-in-the-Loop</li>
                  <li>Agent Evaluation</li>
                  <li>Observability &amp; Monitoring</li>
                  <li>Agent Security &amp; Deployment</li>
                </ul>
              </article>
              <article class="pillar-card fde">
                <div class="pillar-top">
                  <div class="pillar-symbol">FDE</div>
                  <span class="pillar-number">PILLAR 03</span>
                </div>
                <h3>Forward Deployed Engineering</h3>
                <p>Operate at the intersection of technology, business problems, and implementation—taking AI from prototype into customer environments.</p>
                <ul class="skill-list">
                  <li>Customer Problem Discovery</li>
                  <li>Solution Architecture</li>
                  <li>Enterprise Data &amp; APIs</li>
                  <li>Cloud Infrastructure</li>
                  <li>Software &amp; AI Integration</li>
                  <li>Production Deployment</li>
                  <li>Security &amp; Reliability</li>
                  <li>Monitoring &amp; Improvement</li>
                  <li>Technical Communication</li>
                </ul>
              </article>
            </div>
          </div>
        </section>
        <section class="section" id="fde">
          <div class="container">
            <div class="fde-panel">
              <div class="fde-intro">
                <div class="fde-copy">
                  <span class="section-kicker">Forward Deployed Engineering</span>
                  <h2 class="section-heading">Beyond the demo. <span class="gradient-text">Into production.</span></h2>
                  <p>Modern AI-focused FDEs connect intelligent systems with cloud infrastructure, enterprise data, APIs, and existing applications—while staying accountable to the customer problem.</p>
                </div>
                <div class="fde-equation" aria-label="Forward Deployed Engineering disciplines">
                  <span class="equation-item">Generative AI</span>
                  <span class="equation-plus">+</span>
                  <span class="equation-item">Agentic AI</span>
                  <span class="equation-plus">+</span>
                  <span class="equation-item">Software</span>
                  <span class="equation-plus">+</span>
                  <span class="equation-item">Cloud</span>
                  <span class="equation-plus">+</span>
                  <span class="equation-item">DevOps</span>
                  <span class="equation-plus">+</span>
                  <span class="equation-item">Data</span>
                  <span class="equation-plus">+</span>
                  <span class="equation-item">Security</span>
                </div>
              </div>
              <div class="workflow" aria-label="Forward Deployed Engineering workflow">
                <div class="workflow-step">
                  <span>01</span>
                  <strong>Understand</strong>
                </div>
                <div class="workflow-step">
                  <span>02</span>
                  <strong>Design</strong>
                </div>
                <div class="workflow-step">
                  <span>03</span>
                  <strong>Build</strong>
                </div>
                <div class="workflow-step">
                  <span>04</span>
                  <strong>Integrate</strong>
                </div>
                <div class="workflow-step">
                  <span>05</span>
                  <strong>Deploy</strong>
                </div>
                <div class="workflow-step">
                  <span>06</span>
                  <strong>Monitor</strong>
                </div>
                <div class="workflow-step">
                  <span>07</span>
                  <strong>Improve</strong>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section class="section architecture" id="architecture">
          <div class="container">
            <div class="architecture-heading">
              <div>
                <span class="section-kicker">Production architecture</span>
                <h2 class="section-heading">See how an intelligent system <span class="gradient-text">fits together.</span></h2>
              </div>
              <p class="architecture-note">A production AI solution is not just a model. It is an engineered system with data, orchestration, security, evaluation, and operations.</p>
            </div>
            <div class="architecture-panel">
              <div class="architecture-bar">
                <span class="architecture-title">Reference system / online</span>
                <span class="architecture-meta">Idea → intelligence → outcome</span>
              </div>
              <div class="architecture-flow" aria-label="Production AI reference architecture">
                <article class="architecture-node">
                  <span class="node-index">LAYER 01</span>
                  <h3>Experience</h3>
                  <div class="node-tags">
                    <span>Web</span>
                    <span>Mobile</span>
                    <span>API</span>
                  </div>
                </article>
                <span class="architecture-connector" aria-hidden="true"></span>
                <article class="architecture-node">
                  <span class="node-index">LAYER 02</span>
                  <h3>Agent Runtime</h3>
                  <div class="node-tags">
                    <span>Reasoning</span>
                    <span>Tools</span>
                    <span>Memory</span>
                  </div>
                </article>
                <span class="architecture-connector" aria-hidden="true"></span>
                <article class="architecture-node">
                  <span class="node-index">LAYER 03</span>
                  <h3>Knowledge</h3>
                  <div class="node-tags">
                    <span>RAG</span>
                    <span>Embeddings</span>
                    <span>Vector DB</span>
                  </div>
                </article>
                <span class="architecture-connector" aria-hidden="true"></span>
                <article class="architecture-node">
                  <span class="node-index">LAYER 04</span>
                  <h3>Intelligence</h3>
                  <div class="node-tags">
                    <span>LLMs</span>
                    <span>Evaluation</span>
                    <span>Guardrails</span>
                  </div>
                </article>
                <span class="architecture-connector" aria-hidden="true"></span>
                <article class="architecture-node">
                  <span class="node-index">LAYER 05</span>
                  <h3>Platform</h3>
                  <div class="node-tags">
                    <span>Cloud</span>
                    <span>Kubernetes</span>
                    <span>CI/CD</span>
                  </div>
                </article>
              </div>
              <div class="architecture-foundation">
                <span class="foundation-label">Foundation controls</span>
                <span>Security</span>
                <i>•</i>
                <span>Human oversight</span>
                <i>•</i>
                <span>Observability</span>
                <i>•</i>
                <span>Cost &amp; performance</span>
                <i>•</i>
                <span>Continuous improvement</span>
              </div>
            </div>
          </div>
        </section>
        <section class="section section-dark" id="stack">
          <div class="container stack-layout">
            <div class="stack-copy">
              <span class="section-kicker">Cloud, DevOps &amp; AI</span>
              <h2 class="section-heading">The complete journey from <span class="gradient-text">code to cloud to intelligence.</span></h2>
              <p class="section-lead">Modern AI engineers need the infrastructure knowledge that makes intelligent applications scalable, secure, observable, and reliable.</p>
              <p class="stack-message">Learn how every layer connects—from model integration and APIs to infrastructure, delivery pipelines, and production operations.</p>
            </div>
            <div class="stack-grid" aria-label="AI engineering production stack">
              <div class="stack-item">
                <span class="stack-icon">
                  <img src="/assets/tools/aws.svg" alt="" />
                </span>
                <div>
                  <strong>AWS &amp; Cloud</strong>
                  <small>Scalable infrastructure</small>
                </div>
              </div>
              <div class="stack-item">
                <span class="stack-icon">
                  <img src="/assets/tools/docker.svg" alt="" />
                </span>
                <div>
                  <strong>Docker</strong>
                  <small>Portable applications</small>
                </div>
              </div>
              <div class="stack-item">
                <span class="stack-icon">
                  <img src="/assets/tools/kubernetes.svg" alt="" />
                </span>
                <div>
                  <strong>Kubernetes</strong>
                  <small>Container orchestration</small>
                </div>
              </div>
              <div class="stack-item">
                <span class="stack-icon">
                  <img src="/assets/tools/terraform.svg" alt="" />
                </span>
                <div>
                  <strong>Terraform</strong>
                  <small>Infrastructure as code</small>
                </div>
              </div>
              <div class="stack-item">
                <span class="stack-icon">
                  <img src="/assets/tools/python.svg" alt="" />
                </span>
                <div>
                  <strong>Python &amp; APIs</strong>
                  <small>Application engineering</small>
                </div>
              </div>
              <div class="stack-item">
                <span class="stack-icon">
                  <img src="/assets/tools/vector.svg" alt="" />
                </span>
                <div>
                  <strong>Vector Data</strong>
                  <small>Retrieval infrastructure</small>
                </div>
              </div>
              <div class="stack-item">
                <span class="stack-icon">CI</span>
                <div>
                  <strong>CI/CD</strong>
                  <small>Automated delivery</small>
                </div>
              </div>
              <div class="stack-item">
                <span class="stack-icon">OBS</span>
                <div>
                  <strong>Observability</strong>
                  <small>Monitor and evaluate</small>
                </div>
              </div>
              <div class="stack-item">
                <span class="stack-icon">SEC</span>
                <div>
                  <strong>AI Security</strong>
                  <small>Responsible production</small>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section class="section" id="method">
          <div class="container">
            <div class="method-head">
              <span class="section-kicker">Learn by building</span>
              <h2 class="section-heading">Practice the complete <span class="gradient-text">engineering lifecycle.</span></h2>
              <p class="section-lead">Projects reflect the decisions, integrations, tests, and operational realities of modern engineering environments.</p>
            </div>
            <div class="pipeline" aria-label="Hands-on engineering project lifecycle">
              <div class="pipeline-step">
                <span>01</span>
                <strong>Problem</strong>
              </div>
              <div class="pipeline-step">
                <span>02</span>
                <strong>Architecture</strong>
              </div>
              <div class="pipeline-step">
                <span>03</span>
                <strong>Development</strong>
              </div>
              <div class="pipeline-step">
                <span>04</span>
                <strong>AI Integration</strong>
              </div>
              <div class="pipeline-step">
                <span>05</span>
                <strong>Cloud Deploy</strong>
              </div>
              <div class="pipeline-step">
                <span>06</span>
                <strong>Testing</strong>
              </div>
              <div class="pipeline-step">
                <span>07</span>
                <strong>Evaluation</strong>
              </div>
              <div class="pipeline-step">
                <span>08</span>
                <strong>Monitoring</strong>
              </div>
              <div class="pipeline-step">
                <span>09</span>
                <strong>Production</strong>
              </div>
            </div>
            <p class="method-quote">You do not just learn what AI can do. <strong>You learn how to build it, deploy it, operate it, and continuously improve it.</strong></p>
          </div>
        </section>
        <section class="section section-dark" id="audiences">
          <div class="container">
            <span class="section-kicker">From learner to AI engineer</span>
            <h2 class="section-heading">Built for people ready to <span class="gradient-text">move forward.</span></h2>
            <p class="section-lead">Strong foundations and problem-solving capabilities help you adapt as models, frameworks, and architectures continue to evolve.</p>
            <div class="audience-grid">
              <article class="audience-card">
                <span>01 / START</span>
                <h3>Students</h3>
                <p>Begin a technology career with modern, production-aware engineering foundations.</p>
              </article>
              <article class="audience-card">
                <span>02 / TRANSITION</span>
                <h3>Software &amp; DevOps Engineers</h3>
                <p>Extend existing engineering skills into AI applications and intelligent systems.</p>
              </article>
              <article class="audience-card">
                <span>03 / EXPAND</span>
                <h3>Cloud Engineers</h3>
                <p>Connect cloud expertise with GenAI workloads, data, models, and evaluation.</p>
              </article>
              <article class="audience-card">
                <span>04 / BUILD</span>
                <h3>Application Developers</h3>
                <p>Design and ship useful products powered by LLMs, RAG, and agents.</p>
              </article>
              <article class="audience-card">
                <span>05 / EVOLVE</span>
                <h3>AI Professionals</h3>
                <p>Move into Agentic AI, production architecture, orchestration, and reliability.</p>
              </article>
              <article class="audience-card">
                <span>06 / TRANSFORM</span>
                <h3>Organizations</h3>
                <p>Develop the engineering capabilities needed to turn AI ambition into outcomes.</p>
              </article>
            </div>
          </div>
        </section>
        <section class="closing" id="start">
          <div class="container">
            <div class="closing-panel">
              <div class="closing-content">
                <span class="section-kicker">Welcome to the AI engineering era</span>
                <h2>Learn. Build. Deploy. <span class="gradient-text">Innovate.</span></h2>
                <p>Where Generative AI meets Agentic AI, Cloud, DevOps, and Forward Deployed Engineering—and where learners become engineers who can take ideas all the way to production.</p>
                <a class="button-primary" href="/login/">Start your journey <span aria-hidden="true">↗</span></a>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer>
        <div class="container footer-inner">
          <div class="footer-brand">Vins <span>Code</span> — Learn. Build. Deploy. Innovate.</div>
          <div>Building the engineers behind the next generation of AI.</div>
          <div>Developed by <a href="https://havins.in" target="_blank" rel="noopener">Havins Technologies</a></div>
        </div>
      </footer>
      <script src="/home.js"></script>
    </body>
  </html>
);
