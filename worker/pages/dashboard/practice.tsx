import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Practice — Code Init"
      page="practice"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script src="/dashboard/practice/practice-page.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <span class="eyebrow">Practice</span>
          <h1 class="page-title">Practice</h1>
          <p>Follow the path step by step: Jupyter, Google Colab, Python, Gen AI, APIs, then the Code Visualizer.</p>
        </div>
        <section class="tracks practice-path" aria-label="Practice path">
          <article class="track" data-lab-card>
            <span class="track-number">01</span>
            <h3>Jupyter</h3>
            <p>Get comfortable with notebooks: cells, kernels, markdown and running code step by step.</p>
            <div class="track-tags">
              <span>Notebooks</span>
              <span>Cells</span>
              <span>Kernels</span>
            </div>
            <div class="track-footer">
              <a class="track-link" href="/dashboard/jupyter/" data-lab-link>Open Jupyter →</a>
              <span class="path-status">Available</span>
            </div>
          </article>
          <article class="track colab" data-colab-card>
            <span class="track-number">02</span>
            <h3>Google Colab</h3>
            <p>Run notebooks in the cloud with free GPUs, Google Drive saving and easy sharing.</p>
            <div class="track-tags">
              <span>Cloud</span>
              <span>GPU</span>
              <span>Drive</span>
            </div>
            <div class="track-footer">
              <a class="track-link" href="/dashboard/colab/" data-colab-link>Open Colab →</a>
              <span class="path-status">Available</span>
            </div>
          </article>
          <article class="track agent" data-python-card>
            <span class="track-number">03</span>
            <h3>Python</h3>
            <p>Your own Python environment, saved to your account: write, run and save scripts, files and packages.</p>
            <div class="track-tags">
              <span>Basics</span>
              <span>Functions</span>
              <span>Data</span>
            </div>
            <div class="track-footer">
              <a class="track-link" href="/dashboard/python/" data-python-link>Open Python →</a>
              <span class="path-status">Available</span>
            </div>
          </article>
          <article class="track fde" data-genai-card>
            <span class="track-number">04</span>
            <h3>Gen AI</h3>
            <p>Gen AI Playground: chat with Gemini or Groq, compare their answers side by side, or watch two AIs debate a topic.</p>
            <div class="track-tags">
              <span>Gemini</span>
              <span>Groq</span>
              <span>Prompts</span>
            </div>
            <div class="track-footer">
              <a class="track-link" href="/dashboard/genai/" data-genai-link>Open playground →</a>
              <span class="path-status">Available</span>
            </div>
          </article>
          <article class="track fde" data-apis-card>
            <span class="track-number">05</span>
            <h3>API's</h3>
            <p>Call real free LLM APIs from 30 providers: send a request, see the status code and raw JSON, and get the Python and curl code.</p>
            <div class="track-tags">
              <span>REST</span>
              <span>JSON</span>
              <span>Free LLMs</span>
            </div>
            <div class="track-footer">
              <a class="track-link" href="/dashboard/apis/" data-apis-link>Open API's →</a>
              <span class="path-status">Available</span>
            </div>
          </article>
          <article class="track visualizer" data-visualizer-card>
            <span class="track-number">06</span>
            <h3>Code Visualizer</h3>
            <p>Watch Python run line by line: see variables, function calls and output change at every step.</p>
            <div class="track-tags">
              <span>Step by step</span>
              <span>Variables</span>
              <span>Debugging</span>
            </div>
            <div class="track-footer">
              <a class="track-link" href="/dashboard/visualizer/" data-visualizer-link>Open Visualizer →</a>
              <span class="path-status">Available</span>
            </div>
          </article>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
