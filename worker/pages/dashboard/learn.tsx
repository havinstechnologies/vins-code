import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Learn — Code Init"
      page="learn"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="section-head section-head-first" id="tracks">
          <div>
            <div class="section-kicker">
              <span class="eyebrow">Choose your focus</span>
              <span class="section-count">3 paths</span>
            </div>
            <h2>AI engineering paths</h2>
          </div>
          <p>Choose one as your active focus or open any path to review its concepts and outcomes.</p>
        </div>
        <section class="tracks" aria-label="AI engineering learning paths">
          <article class="track" data-track-card="generative-ai">
            <span class="track-number">01</span>
            <h3>Generative AI</h3>
            <p>Engineer reliable applications powered by language models, retrieval, and evaluation.</p>
            <div class="track-tags">
              <span>LLMs</span>
              <span>RAG</span>
              <span>Embeddings</span>
              <span>Evaluation</span>
            </div>
            <div class="track-footer">
              <a class="track-link" href="/#generative-ai">Explore path →</a>
              <button class="track-select" type="button" data-track="generative-ai" aria-pressed="false">Set as focus</button>
            </div>
          </article>
          <article class="track agent" data-track-card="agentic-ai">
            <span class="track-number">02</span>
            <h3>Agentic AI</h3>
            <p>Design systems that reason, use tools, manage context, and execute workflows safely.</p>
            <div class="track-tags">
              <span>Agents</span>
              <span>Tools</span>
              <span>Memory</span>
              <span>Orchestration</span>
            </div>
            <div class="track-footer">
              <a class="track-link" href="/#agentic-ai">Explore path →</a>
              <button class="track-select" type="button" data-track="agentic-ai" aria-pressed="false">Set as focus</button>
            </div>
          </article>
          <article class="track fde" data-track-card="fde">
            <span class="track-number">03</span>
            <h3>Forward Deployed Engineering</h3>
            <p>Connect customer problems to production AI through architecture and implementation.</p>
            <div class="track-tags">
              <span>Discovery</span>
              <span>Cloud</span>
              <span>Integration</span>
              <span>Operations</span>
            </div>
            <div class="track-footer">
              <a class="track-link" href="/#fde">Explore path →</a>
              <button class="track-select" type="button" data-track="fde" aria-pressed="false">Set as focus</button>
            </div>
          </article>
        </section>
        <section class="roadmap" id="learning-roadmap" aria-label="Code Init learning method">
          <article class="roadmap-step">
            <span class="roadmap-number">01</span>
            <div>
              <strong>Learn the system</strong>
              <p>Understand the models, patterns, trade-offs, and architecture.</p>
            </div>
          </article>
          <article class="roadmap-step">
            <span class="roadmap-number">02</span>
            <div>
              <strong>Build the workflow</strong>
              <p>Turn theory into a working, testable engineering project.</p>
            </div>
          </article>
          <article class="roadmap-step">
            <span class="roadmap-number">03</span>
            <div>
              <strong>Deploy with confidence</strong>
              <p>Add evaluation, observability, safety, and operations.</p>
            </div>
          </article>
        </section>
        <section class="action-panel" id="architecture" aria-label="Production architecture action">
          <div>
            <h3>See the complete production system</h3>
            <p>Connect experience, agents, knowledge, models, and cloud infrastructure in one architecture.</p>
          </div>
          <a class="action-link" href="/#architecture">Open architecture <span aria-hidden="true">↗</span></a>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
