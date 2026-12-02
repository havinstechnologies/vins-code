import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Code Visualizer — Code Init"
      page="practice"
      bodyClass="lab-page"
      footer={false}
      head={<>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
      </>}
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/practice-points.js"></script>
        <script type="module" src="/dashboard/visualizer/visualizer.js"></script>
        <script src="/dashboard/visualizer/visualizer-page.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="lab-stage" id="lab-stage">
        <div class="lab-toolbar">
          <a class="lab-back" href="/dashboard/practice/"><span aria-hidden="true">←</span> Practice</a>
          <h1 class="lab-title">Code Visualizer</h1>
          <span class="py-env" id="vz-env" role="status" aria-live="polite">
            <span class="py-dot" aria-hidden="true"></span>
            <span id="vz-env-text">Starting…</span>
          </span>
          <div class="lab-tools">
            <span class="py-save" id="vz-save" role="status" aria-live="polite"></span>
            {" "}
            <button class="lab-tool" type="button" id="lab-fullscreen" aria-pressed="false">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"></path>
              </svg>
              {" "}
              <span id="lab-fullscreen-label">Full screen</span>
            </button>
          </div>
        </div>
        {/* Start / step controls */}
        <div class="vz-controls">
          <div class="vz-controls-side">
          </div>
          <div class="vz-controls-main">
            <button class="vz-start" type="button" id="vz-start" disabled>
              <span class="vz-start-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" focusable="false">
                  <path d="M7 4v16l13-8z"></path>
                </svg>
              </span>
              {" "}
              <span id="vz-start-label">Start Visualizer</span>
            </button>
            <div class="vz-player" id="vz-player" hidden>
              <button class="vz-btn" type="button" id="vz-prev" title="Previous step (←)">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                  <path d="M6 5v14M18 6l-8 6 8 6z"></path>
                </svg>
                <span>Prev</span>
              </button>
              <div class="vz-progress">
                <button class="vz-play" type="button" id="vz-play" aria-label="Play" title="Play / pause (Space)">
                  <svg class="vz-i-play" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true" focusable="false">
                    <path d="M7 4v16l13-8z"></path>
                  </svg>
                  <svg class="vz-i-pause" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true" focusable="false">
                    <path d="M6 4h4v16H6zM14 4h4v16h-4z"></path>
                  </svg>
                </button>
                <div class="vz-progress-body">
                  <span class="vz-count" id="vz-count">Step 1 of 1</span>
                  {" "}
                  <label class="visually-hidden" for="vz-scrub">Step</label>
                  {" "}
                  <input type="range" id="vz-scrub" min="1" max="1" value="1" />
                </div>
              </div>
              <button class="vz-btn vz-speed" type="button" id="vz-speed" title="Playback speed">1x</button>
              {" "}
              <button class="vz-btn" type="button" id="vz-next" title="Next step (→)">
                <span>Next</span>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                  <path d="M18 5v14M6 6l8 6-8 6z"></path>
                </svg>
              </button>
            </div>
          </div>
          <div class="vz-controls-side vz-controls-end">
            <button class="vz-btn vz-edit" type="button" id="vz-edit" hidden>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"></path>
              </svg>
              <span>Edit code</span>
            </button>
          </div>
        </div>
        <div class="vz-body">
          {/* Code */}
          <section class="vz-code-wrap" aria-label="Code editor">
            <div class="vz-editor" id="vz-editor">
              <pre class="vz-gutter" id="vz-gutter" aria-hidden="true">{"1"}</pre>
              <div class="vz-code">
                <div class="vz-band" id="vz-band" hidden></div>
                <pre class="vz-hl" id="vz-hl" aria-hidden="true"></pre>
                <label class="visually-hidden" for="vz-text">Python code</label>
                {" "}
                <textarea id="vz-text" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" placeholder="# Write your Python code here"></textarea>
              </div>
            </div>
            <details class="vz-stdin">
              <summary>Program input <span>for input() — one line per call</span></summary>
              <label class="visually-hidden" for="vz-stdin">Program input</label>
              {" "}
              <textarea id="vz-stdin" rows="3" spellcheck="false" placeholder={"e.g.\nAsha\n21"}></textarea>
            </details>
          </section>
          {/* What the program is doing */}
          <section class="vz-view" aria-label="Visualization">
            <div class="vz-explain" id="vz-explain" role="status" aria-live="polite">Write some Python on the left, then press <strong>Start Visualizer</strong> to watch it run step by step.</div>
            <div class="vz-frames" id="vz-frames">
              <div class="vz-canvas" id="vz-canvas">
                <svg class="vz-arrows" id="vz-arrows" aria-hidden="true" focusable="false">
                  <defs>
                    <marker id="vz-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                      <path d="M0 0L10 5L0 10z" fill="#22c3d8"></path>
                    </marker>
                    <marker id="vz-head-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                      <path d="M0 0L10 5L0 10z" fill="#6f655c"></path>
                    </marker>
                    <marker id="vz-head-ret" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                      <path d="M0 0L10 5L0 10z" fill="#53e69d"></path>
                    </marker>
                  </defs>
                </svg>
                <div class="vz-main-col" id="vz-main-col"></div>
                <div class="vz-fn-col" id="vz-fn-col"></div>
              </div>
            </div>
          </section>
        </div>
      </div>
      <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
  </DashboardPage>
);
