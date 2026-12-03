import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Vins Code authenticated AI engineering learning dashboard."
      title="API's — Vins Code"
      page="practice"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/practice-points.js"></script>
        <script type="module" src="/dashboard/apis/apis.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container api apx">
        <a class="lab-back" href="/dashboard/practice/"><span aria-hidden="true">←</span> Practice</a>
        <header class="apx-hero">
          <div class="apx-hero-copy">
            <span class="eyebrow">Practice · 05 · API console</span>
            <h1 class="page-title">Free LLM <span>API</span> Playground</h1>
            <p>Send real requests to <b id="api-count">30</b> free LLM providers. See the status code, latency, tokens and raw JSON — then copy working Python, JavaScript or curl.</p>
          </div>
          <dl class="apx-stats" id="apx-stats">
            <div>
              <dt>Providers</dt>
              <dd id="apx-s-providers">—</dd>
            </div>
            <div>
              <dt>Ready now</dt>
              <dd id="apx-s-ready">—</dd>
            </div>
            <div>
              <dt>Free models</dt>
              <dd id="apx-s-models">—</dd>
            </div>
            <div class="apx-window" id="api-window" role="status" aria-live="polite">
              <dt>Access today</dt>
              <dd>
                <span class="apx-ring" id="apx-ring"></span>
                <span id="apx-window-text">—</span>
              </dd>
            </div>
          </dl>
        </header>
        <section class="apx-console" aria-labelledby="api-play-title">
          <h2 id="api-play-title" class="visually-hidden">Request console</h2>
          <form class="apx-req" id="api-form">
            <div class="apx-bar">
              <span class="apx-method">POST</span>
              {" "}
              <span class="apx-url" id="apx-url" title="Endpoint">/chat/completions</span>
              {" "}
              <button type="submit" class="apx-send" id="api-send">
                <span class="apx-send-label">Send</span>
                <kbd>⌘↵</kbd>
              </button>
            </div>
            <div class="apx-pickers">
              <label class="apx-field">
                <span>Provider</span>
                <select id="api-provider"></select>
              </label>
              {" "}
              <label class="apx-field apx-grow">
                <span>Model</span>
                <input id="api-model" list="api-models" maxlength="120" autocomplete="off" spellcheck="false" />
                <datalist id="api-models"></datalist>
              </label>
            </div>
            <p class="apx-note" id="api-note"></p>
            <div class="apx-keyrow" id="apx-keyrow" hidden>
              <div class="apx-keyrow-top">
                <span class="apx-key-icon" aria-hidden="true">🔑</span>
                {" "}
                <label class="visually-hidden" for="api-key">Your API key</label>
                {" "}
                <input id="api-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="400" placeholder="Paste your API key" />
                {" "}
                <button type="button" class="apx-key-save" id="api-key-save">Save key</button>
                {" "}
                <button type="button" class="apx-key-remove" id="api-key-remove">Remove</button>
              </div>
              <div class="apx-keyrow-foot">
                <a class="apx-key-link" id="api-key-link" target="_blank" rel="noopener noreferrer">Get a free key ↗</a>
                {" "}
                <span class="apx-keynote" id="apx-keynote"></span>
              </div>
            </div>
            <div class="apx-subtabs" role="tablist" aria-label="Request">
              <button type="button" role="tab" aria-selected="true" data-req="messages">Messages</button>
              {" "}
              <button type="button" role="tab" aria-selected="false" data-req="params">Parameters</button>
            </div>
            <div class="apx-pane" data-pane="messages">
              <label class="apx-msg">
                <span class="apx-role apx-role-system">system</span>
                <input id="api-system" maxlength="2000" placeholder="You are a helpful assistant. (optional)" />
              </label>
              {" "}
              <label class="apx-msg">
                <span class="apx-role apx-role-user">user</span>
                <textarea id="api-prompt" rows="5" maxlength="8000">{"Explain what an API is in two sentences."}</textarea>
              </label>
              <div class="apx-presets" id="apx-presets" aria-label="Example prompts"></div>
            </div>
            <div class="apx-pane" data-pane="params" hidden>
              <label class="apx-slider">
                <span>temperature <output id="apx-temp-out">0.7</output></span>
                <input id="api-temp" type="range" min="0" max="2" step="0.1" value="0.7" />
                <small>Lower = focused and repeatable · higher = more creative</small>
              </label>
              {" "}
              <label class="apx-slider">
                <span>max_tokens <output id="apx-max-out">512</output></span>
                <input id="api-max" type="range" min="16" max="1024" step="16" value="512" />
                <small>Upper limit on the length of the answer</small>
              </label>
            </div>
          </form>
          <div class="apx-res">
            <div class="apx-res-head">
              <div class="apx-tabs" role="tablist" aria-label="Output">
                <button type="button" role="tab" aria-selected="true" data-out="answer">Answer</button>
                {" "}
                <button type="button" role="tab" aria-selected="false" data-out="response">Response</button>
                {" "}
                <button type="button" role="tab" aria-selected="false" data-out="request">Request</button>
                {" "}
                <button type="button" role="tab" aria-selected="false" data-out="python">Python</button>
                {" "}
                <button type="button" role="tab" aria-selected="false" data-out="javascript">JavaScript</button>
                {" "}
                <button type="button" role="tab" aria-selected="false" data-out="curl">curl</button>
              </div>
              <button type="button" class="apx-copy" id="api-copy" aria-label="Copy">Copy</button>
            </div>
            <div class="apx-meta" id="api-meta" aria-live="polite">
              <span class="apx-chip">Ready</span>
              <span class="apx-dim">Send a request to see the response.</span>
            </div>
            <div class="apx-loading" id="apx-loading" hidden>
              <span></span>
            </div>
            <pre class="apx-pre" id="api-pre" tabindex="0" aria-live="polite"><code>{"Send a request to see the answer."}</code></pre>
            <div class="apx-history" id="apx-history" hidden>
              <h3>Recent requests</h3>
              <ol id="apx-history-list"></ol>
            </div>
          </div>
        </section>
        <section class="apx-dir" aria-labelledby="api-dir-title">
          <div class="apx-dir-head">
            <div>
              <h2 id="api-dir-title">Provider directory</h2>
              <p class="apx-dim" id="apx-dir-count"></p>
            </div>
            <div class="apx-dir-tools">
              <label class="apx-search">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7"></circle>
                  <path d="m20 20-3.5-3.5"></path>
                </svg>
                <input id="api-search" type="search" placeholder="Search providers or models…" aria-label="Search providers or models" />
              </label>
              {" "}
              <select id="apx-sort" aria-label="Sort providers">
                <option value="ready">Ready first</option>
                <option value="models">Most free models</option>
                <option value="context">Largest context</option>
                <option value="name">Name A–Z</option>
              </select>
            </div>
          </div>
          <div class="apx-chips" id="apx-chips" role="group" aria-label="Filter">
            <label class="apx-toggle"><input type="checkbox" id="api-only-ready" /> Ready to try</label>
          </div>
          <div class="apx-grid" id="api-grid"></div>
          <p class="api-src">Data: <a href="https://github.com/open-free-llm-api/awesome-freellm-apis" target="_blank" rel="noopener noreferrer">awesome-freellm-apis</a> (MIT) · <span id="api-updated"></span></p>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
