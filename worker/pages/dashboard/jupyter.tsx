import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Jupyter — Code Init"
      page="practice"
      bodyClass="lab-page"
      footer={false}
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/practice-points.js"></script>
        <script type="module" src="/dashboard/jupyter/jupyter-helper.js"></script>
        <script src="/dashboard/jupyter/jupyter-page.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="lab-stage" id="lab-stage">
        <div class="lab-toolbar">
          <a class="lab-back" href="/dashboard/practice/"><span aria-hidden="true">←</span> Practice</a>
          <h1 class="lab-title">Jupyter</h1>
          <div class="lab-tools">
            <button class="lab-tool jh-toggle" type="button" id="jh-toggle" aria-controls="jh-panel" aria-expanded="false">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <path d="M12 3l1.4 4.1L17.5 8.5l-4.1 1.4L12 14l-1.4-4.1-4.1-1.4 4.1-1.4L12 3zM18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"></path>
              </svg>
              {" "}
              <span>AI helper</span>
            </button>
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
        <div class="jh-workspace">
          <iframe class="lab-frame" id="lab-frame" title="JupyterLab" src="/jupyterlite/lab/" referrerpolicy="same-origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads allow-modals" allow="clipboard-read; clipboard-write; fullscreen" allowfullscreen></iframe>
          <aside class="jh-panel" id="jh-panel" aria-label="Jupyter AI helper" hidden>
            <div class="jh-head">
              <div>
                <strong>Notebook helper</strong>
                <span id="jh-status" role="status" aria-live="polite">Connecting to AI…</span>
              </div>
              <button class="jh-icon" id="jh-close" type="button" aria-label="Close AI helper">×</button>
            </div>
            <div class="jh-models">
              <label for="jh-connection">API tag</label>
              {" "}
              <select id="jh-connection" aria-label="API connection tag">
                <option value="vardan">vardan</option>
                <option value="veera">veera</option>
                <option value="abi">abi</option>
              </select>
              {" "}
              <label for="jh-model">Model</label>
              {" "}
              <select id="jh-model" disabled></select>
            </div>
            <div class="jh-alert" id="jh-alert" role="status" hidden>
              <span id="jh-alert-text">An error appeared in your notebook.</span>
              {" "}
              <button type="button" id="jh-alert-ask">Ask AI to fix it</button>
            </div>
            <div class="jh-log" id="jh-log" role="log" aria-live="polite" aria-label="AI helper conversation">
              <div class="jh-empty" id="jh-empty">
                <strong>Ask about your notebook</strong>
                <span>Just ask — the helper reads the cell you are editing and any error on screen. Code in the answer can be inserted straight into that cell.</span>
              </div>
            </div>
            <form class="jh-form" id="jh-form">
              <div class="jh-context-actions">
                <button type="button" id="jh-selection">Add selection</button>
                {" "}
                <button type="button" id="jh-clear">New chat</button>
              </div>
              <label class="visually-hidden" for="jh-prompt">Question for the notebook helper</label>
              {" "}
              <textarea id="jh-prompt" rows="3" maxlength="8000" placeholder="Ask about Python, an error, output, or a notebook idea…" required></textarea>
              {" "}
              <button class="jh-send" id="jh-send" type="submit" disabled>Ask AI <span aria-hidden="true">↑</span></button>
            </form>
          </aside>
        </div>
      </div>
      <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
  </DashboardPage>
);
