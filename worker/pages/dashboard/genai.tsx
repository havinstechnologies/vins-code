import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Gen AI Playground — Code Init"
      page="practice"
      bodyClass="lab-page gx-page"
      footer={false}
      afterShell={<>
        <dialog class="gx-dialog gx-history" id="gx-history" aria-labelledby="gx-history-title">
          <div class="gx-dialog-card">
            <div class="gx-history-head">
              <h2 id="gx-history-title">Your chats</h2>
              <button type="button" class="lab-tool" id="gx-history-close" aria-label="Close">✕</button>
            </div>
            <label class="visually-hidden" for="gx-history-search">Search chats</label>
            {" "}
            <input type="search" id="gx-history-search" class="gx-history-search" placeholder="Search your chats" autocomplete="off" />
            <ul class="gx-history-list" id="gx-history-list">
              <li class="gx-history-empty">Loading…</li>
            </ul>
            <p class="gx-history-note">🔒 Saved to your account. Only you can see them.</p>
          </div>
        </dialog>
        <dialog class="gx-dialog" id="gx-settings" aria-labelledby="gx-settings-title">
          <form method="dialog" class="gx-dialog-card" id="gx-settings-form">
            <h2 id="gx-settings-title">Settings</h2>
            <label class="gx-field">System prompt (optional) <textarea id="gx-system" rows="3" maxlength="4000" placeholder="e.g. You are a patient Python tutor. Keep answers short."></textarea> </label>
            <div class="gx-dialog-actions">
              <span class="gx-spacer"></span>
              {" "}
              <button type="button" class="lab-tool" id="gx-settings-cancel">Cancel</button>
              {" "}
              <button type="submit" class="lab-tool gx-primary">Save</button>
            </div>
          </form>
        </dialog>
      </>}
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/practice-points.js"></script>
        <script type="module" src="/dashboard/genai/genai.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="lab-stage gx" id="lab-stage">
        <div class="lab-toolbar">
          <a class="lab-back" href="/dashboard/practice/"><span aria-hidden="true">←</span> Practice</a>
          <h1 class="lab-title">Gen AI Playground</h1>
          <div class="gx-modes" role="tablist" aria-label="Mode">
            <button type="button" role="tab" data-mode="chat" aria-selected="true">💬 Chat</button>
            {" "}
            <button type="button" role="tab" data-mode="compare" aria-selected="false">⚖️ Compare</button>
            {" "}
            <button type="button" role="tab" data-mode="dialogue" aria-selected="false">🤖↔🤖 AI dialogue</button>
            {" "}
            <button type="button" role="tab" data-mode="tasks" aria-selected="false">🧰 Tasks</button>
          </div>
          <div class="lab-tools">
            <span class="gx-quota" id="gx-quota" title="Gemini messages left today"></span>
            {" "}
            <span class="gx-saved" id="gx-saved" role="status" aria-live="polite"></span>
            {" "}
            <button class="lab-tool" type="button" id="gx-history-btn" aria-haspopup="dialog">🕘 History</button>
            {" "}
            <button class="lab-tool" type="button" id="gx-settings-btn" aria-haspopup="dialog">⚙️ Settings</button>
            {" "}
            <button class="lab-tool" type="button" id="gx-clear">New chat</button>
          </div>
        </div>
        <div class="gx-body">
          <div class="gx-controls" id="gx-controls">
            <label class="gx-ctl gx-ctl-persona">🎭 Persona <select id="gx-persona"></select></label>
            {" "}
            <label class="gx-ctl">🎛️ Creativity <select id="gx-temp"><option value="0.2">Precise</option><option value="0.8" selected>Balanced</option><option value="1.2">Creative</option></select></label>
            {" "}
            <label class="gx-ctl">📏 Length <select id="gx-len"><option value="256">Short</option><option value="1024" selected>Medium</option><option value="2048">Long</option></select></label>
            {" "}
            <span class="gx-spacer"></span>
            {" "}
            <button type="button" class="lab-tool" id="gx-export" title="Download this conversation as a Markdown file">⬇️ Export</button>
          </div>
          {/* Chat: one model */}
          <section class="gx-panel" data-panel="chat">
            <div class="gx-pick">
              <label>Model <select id="gx-chat-model"></select> </label>
            </div>
            <div class="gx-log" id="gx-chat-log" role="log" aria-live="polite"></div>
          </section>
          {/* Compare: Gemini vs Groq side by side */}
          <section class="gx-panel gx-compare" data-panel="compare" hidden>
            <div class="gx-col">
              <div class="gx-col-head gx-gemini">Gemini <select id="gx-cmp-a"></select></div>
              <div class="gx-log" id="gx-cmp-log-a" role="log" aria-live="polite"></div>
            </div>
            <div class="gx-col">
              <div class="gx-col-head gx-groq">Groq <select id="gx-cmp-b"></select></div>
              <div class="gx-log" id="gx-cmp-log-b" role="log" aria-live="polite"></div>
            </div>
          </section>
          {/* AI-to-AI dialogue */}
          <section class="gx-panel" data-panel="dialogue" hidden>
            <div class="gx-pick gx-dlg-setup">
              <label>Speaker A <select id="gx-dlg-a"></select></label>
              {" "}
              <label>Speaker B <select id="gx-dlg-b"></select></label>
              {" "}
              <label>Turns <select id="gx-dlg-turns"><option>4</option><option selected>6</option><option>8</option><option>10</option></select></label>
              {" "}
              <button type="button" class="lab-tool" id="gx-dlg-stop" hidden>■ Stop</button>
            </div>
            <div class="gx-log" id="gx-dlg-log" role="log" aria-live="polite"></div>
          </section>
          {/* Tasks: ready-made tools */}
          <section class="gx-panel" data-panel="tasks" hidden>
            <div class="gx-tasks" id="gx-tasks" role="radiogroup" aria-label="Task"></div>
            <div class="gx-pick gx-task-opts">
              <label>Model <select id="gx-task-model"></select></label>
              {" "}
              <label id="gx-task-lang-wrap" hidden>Language <select id="gx-task-lang"><option>Hindi</option><option>Telugu</option><option>Tamil</option><option>Kannada</option><option>Malayalam</option><option>Marathi</option><option>Bengali</option><option selected>English</option><option>Spanish</option><option>French</option><option>German</option><option>Japanese</option><option>Arabic</option></select></label>
              {" "}
              <label id="gx-task-count-wrap" hidden>Questions <select id="gx-task-count"><option>3</option><option selected>5</option><option>10</option></select></label>
            </div>
            <div class="gx-log" id="gx-task-log" role="log" aria-live="polite"></div>
          </section>
          <form class="gx-input" id="gx-form">
            <label class="visually-hidden" for="gx-text">Message</label>
            {" "}
            <textarea id="gx-text" rows="1" maxlength="8000" placeholder="Message Gemini…" autocomplete="off"></textarea>
            {" "}
            <button type="button" class="gx-mic" id="gx-mic" aria-label="Speak your message" aria-pressed="false" title="Speak (uses your browser's speech recognition)" hidden>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <rect x="9" y="3" width="6" height="12" rx="3"></rect>
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3"></path>
              </svg>
            </button>
            {" "}
            <button type="submit" class="gx-send" id="gx-send" aria-label="Send">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <path d="M5 12h14M13 6l6 6-6 6"></path>
              </svg>
            </button>
          </form>
          <p class="gx-foot">AI answers can be wrong. Don't share passwords or private data. Gemini and Groq run on Code Init's AI keys.</p>
        </div>
      </div>
      <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
  </DashboardPage>
);
