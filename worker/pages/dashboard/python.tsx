import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Python — Code Init"
      page="practice"
      bodyClass="lab-page py-page"
      footer={false}
      afterMain={<>
        <dialog class="py-dialog" id="py-input-dialog" aria-labelledby="py-input-title">
          <form method="dialog" class="py-dialog-card" id="py-input-form">
            <div class="py-dialog-head">
              <span class="py-dialog-badge" aria-hidden="true">&gt;_</span>
              <div>
                <strong id="py-input-title">Your program is asking for input</strong>
                {" "}
                <span class="py-dialog-sub">input()</span>
              </div>
            </div>
            <label class="py-dialog-prompt" for="py-input-field" id="py-input-prompt"></label>
            {" "}
            <input class="py-dialog-field" id="py-input-field" type="text" autocomplete="off" spellcheck="false" maxlength="4000" />
            <div class="py-dialog-actions">
              <button class="py-dialog-btn" type="button" id="py-input-cancel">Cancel</button>
              {" "}
              <button class="py-dialog-btn py-dialog-primary" type="submit" id="py-input-send">Send <kbd>↵</kbd></button>
            </div>
          </form>
        </dialog>
      </>}
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/practice-points.js"></script>
        <script type="module" src="/dashboard/python/python-page.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="lab-stage" id="lab-stage">
        <div class="lab-toolbar">
          <a class="lab-back" href="/dashboard/practice/"><span aria-hidden="true">←</span> Practice</a>
          <h1 class="lab-title">Python</h1>
          <span class="py-env" id="py-env" role="status" aria-live="polite">
            <span class="py-dot" aria-hidden="true"></span>
            <span id="py-env-text">Starting…</span>
          </span>
          <div class="lab-tools">
            <span class="py-save" id="py-save" role="status" aria-live="polite"></span>
            {" "}
            <button class="lab-tool py-run" type="button" id="py-run" disabled title="Run (Ctrl/⌘ + Enter)">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true" focusable="false">
                <path d="M7 4v16l13-8z"></path>
              </svg>
              <span>Run</span>
            </button>
            {" "}
            <button class="lab-tool" type="button" id="py-stop" disabled title="Stop the running program">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true" focusable="false">
                <rect x="5" y="5" width="14" height="14" rx="2"></rect>
              </svg>
              <span>Stop</span>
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
        <div class="py-body">
          {/* Files saved to this account */}
          <aside class="py-side" aria-label="Your files">
            <div class="py-side-head">
              <strong>Files</strong>
              <div class="py-side-actions">
                <button class="py-icon" type="button" id="py-new" title="New file" aria-label="New file">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">
                    <path d="M12 5v14M5 12h14"></path>
                  </svg>
                </button>
                {" "}
                <label class="py-icon" title="Upload files" aria-label="Upload files">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                    <path d="M12 16V4M7 9l5-5 5 5M4 20h16"></path>
                  </svg>
                  {" "}
                  <input type="file" id="py-upload" multiple accept=".py,.txt,.csv,.json,.md,.tsv,.xml,.html,.yaml,.yml,.ini,.cfg,.toml" hidden />
                </label>
              </div>
            </div>
            <ul class="py-files" id="py-files">
              <li class="py-files-empty">Loading…</li>
            </ul>
            <div class="py-side-head">
              <strong>Packages</strong>
            </div>
            <form class="py-pkg-form" id="py-pkg-form">
              <label class="visually-hidden" for="py-pkg-input">Package name</label>
              {" "}
              <input id="py-pkg-input" type="text" placeholder="e.g. requests" autocomplete="off" spellcheck="false" maxlength="80" />
              {" "}
              <button type="submit" class="py-icon" aria-label="Install package" title="Install">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                  <path d="M12 4v12M7 11l5 5 5-5M4 20h16"></path>
                </svg>
              </button>
            </form>
            <ul class="py-pkgs" id="py-pkgs"></ul>
            <p class="py-side-note">Built in: numpy, pandas, matplotlib, scipy, scikit-learn and more load automatically when you import them.</p>
          </aside>
          {/* Editor */}
          <section class="py-editor-wrap" aria-label="Code editor">
            <div class="py-tab" id="py-tab">main.py</div>
            <div class="py-editor">
              <pre class="py-gutter" id="py-gutter" aria-hidden="true">{"1"}</pre>
              <label class="visually-hidden" for="py-code">Python code</label>
              {" "}
              <textarea id="py-code" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" disabled></textarea>
            </div>
          </section>
          {/* Output */}
          <section class="py-out-wrap" aria-label="Output">
            <div class="py-out-head">
              <strong>Output</strong>
              {" "}
              <button class="py-link" type="button" id="py-clear">Clear</button>
            </div>
            <div class="py-out" id="py-out" role="log" aria-live="polite"></div>
          </section>
        </div>
      </div>
      <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
  </DashboardPage>
);
