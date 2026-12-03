import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Vins Code authenticated AI engineering learning dashboard."
      title="Vins Code CLI — chat with AI in your terminal"
      page="tools"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/cli/cli.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container cli">
        <a class="lab-back" href="/dashboard/tools/"><span aria-hidden="true">←</span> Tools</a>
        <header class="cli-hero">
          <div class="cli-hero-copy">
            <span class="eyebrow">Tools · Command line</span>
            <h1 class="page-title">Vins Code <span>CLI</span></h1>
            <p>Chat with Vins Code in a full-screen terminal assistant. Sign in once with your browser — no passwords or API keys in the terminal — then ask questions, inspect projects, edit files, run tests, build projects and create files. Requested terminal actions run automatically with Full Terminal Access and no command approval prompts.</p>
            <div class="cli-hero-actions">
              <a class="primary-action" href="#install">Install the CLI <span aria-hidden="true">↓</span></a>
              {" "}
              <span class="cli-pill">Free · unlimited · macOS, Linux &amp; Windows</span>
            </div>
          </div>
          <div class="cli-term" aria-label="Example terminal session">
            <div class="cli-term-bar">
              <i></i>
              <i></i>
              <i></i>
              <span>Terminal — vinscode</span>
            </div>
            <pre class="cli-term-body" id="cli-demo" aria-hidden="true"></pre>
          </div>
        </header>
        <section class="cli-approve" id="cli-approve" aria-labelledby="cli-approve-title" hidden>
          <div class="cli-approve-icon" aria-hidden="true">🔐</div>
          <div class="cli-approve-body">
            <h2 id="cli-approve-title">Approve a terminal sign-in</h2>
            <p>Only approve if <b>you</b> just ran <code>vinscode login</code> and the code below matches your terminal.</p>
            <form class="cli-approve-form" id="cli-approve-form">
              <label class="visually-hidden" for="cli-code">Code shown in your terminal</label>
              {" "}
              <input id="cli-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" placeholder="ABCD-EFGH" required />
              {" "}
              <button class="primary-action" id="cli-approve-btn" type="submit">Approve</button>
            </form>
            <p class="cli-approve-status" id="cli-approve-status" role="status" aria-live="polite"></p>
          </div>
        </section>
        <section class="cli-steps" id="install" aria-labelledby="cli-install-title">
          <h2 id="cli-install-title">Get started in 3 steps</h2>
          <ol>
            <li>
              <h3>Install</h3>
              <div class="cli-os" role="tablist" aria-label="Your system">
                <button type="button" role="tab" data-os="unix" aria-selected="true">macOS / Linux</button>
                {" "}
                <button type="button" role="tab" data-os="win" aria-selected="false">Windows</button>
              </div>
              <div class="cli-cmd" data-os-pane="unix">
                <code>curl -fsSL https://vins-code.havinstechnologies.workers.dev/cli/install.sh | sh</code>
                <button type="button" class="cli-copy" data-copy="curl -fsSL https://vins-code.havinstechnologies.workers.dev/cli/install.sh | sh">Copy</button>
              </div>
              <div class="cli-cmd" data-os-pane="win" hidden>
                <code>irm https://vins-code.havinstechnologies.workers.dev/cli/install.ps1 | iex</code>
                <button type="button" class="cli-copy" data-copy="irm https://vins-code.havinstechnologies.workers.dev/cli/install.ps1 | iex">Copy</button>
              </div>
              <p class="cli-hint">The installer launches Vins Code automatically. Approve the browser login and the full-screen welcome opens. Needs <a href="https://nodejs.org" target="_blank" rel="noopener noreferrer">Node.js 18+</a>. Prefer a manual install? <a href="/cli/vinscode.mjs" download>Download vinscode.mjs</a>.</p>
            </li>
            <li>
              <h3>Sign in</h3>
              <div class="cli-cmd">
                <code>vinscode login --start</code>
                <button type="button" class="cli-copy" data-copy="vinscode login --start">Copy</button>
              </div>
              <p class="cli-hint">The installer normally does this for you. Your browser opens with a code; approve it and Vins Code opens full-screen.</p>
            </li>
            <li>
              <h3>Chat</h3>
              <div class="cli-cmd">
                <code>vinscode</code>
                <button type="button" class="cli-copy" data-copy="vinscode">Copy</button>
              </div>
              <p class="cli-hint">Type a question and press Enter. <code>/help</code> lists every command.</p>
            </li>
          </ol>
        </section>
        <section class="cli-ref" aria-labelledby="cli-ref-title">
          <h2 id="cli-ref-title">Commands</h2>
          <div class="cli-ref-grid">
            <div class="cli-ref-card">
              <h3>In your shell</h3>
              <dl>
                <dt>
                  <code>vinscode</code>
                </dt>
                <dd>Start an interactive chat</dd>
                <dt>
                  <code>vinscode ask "…"</code>
                </dt>
                <dd>One answer, then exit</dd>
                <dt>
                  <code>cat app.py | vinscode ask "find the bug"</code>
                </dt>
                <dd>Pipe a file or command output in</dd>
                <dt>
                  <code>vinscode models</code>
                </dt>
                <dd>List the Vins Code AI models</dd>
                <dt><code>vinscode whoami</code> · <code>logout</code> · <code>update</code></dt>
                <dd>Account and maintenance</dd>
              </dl>
            </div>
            <div class="cli-ref-card">
              <h3>Inside a chat</h3>
              <dl>
                <dt>
                  <code>/run npm test</code>
                </dt>
                <dd>Run your own command directly</dd>
                <dt><code>/cd path</code> · <code>/pwd</code></dt>
                <dd>Change or show the working directory</dd>
                <dt>
                  <code>/file notes.txt</code>
                </dt>
                <dd>Attach a text file to your next message</dd>
                <dt>
                  <code>/system You are a Python tutor</code>
                </dt>
                <dd>Set how Vins Code should answer</dd>
                <dt><code>/save</code> · <code>/copy</code> · <code>/exit</code></dt>
                <dd>Save as Markdown, copy last answer, quit</dd>
              </dl>
            </div>
            <div class="cli-ref-card cli-ref-sec">
              <h3>Full terminal access</h3>
              <ul>
                <li>Vins Code uses the terminal with the same permissions as your operating-system account—never more.</li>
                <li><b>Full Terminal Access is always enabled after sign-in:</b> Vins Code runs requested commands automatically without asking for approval.</li>
                <li>Sign-in happens in your browser; the terminal never sees your password.</li>
                <li>The terminal token is stored in <code>~/.vinscode/config.json</code>, readable only by you. <code>vinscode logout</code> revokes it.</li>
                <li>Provider keys stay on Vins Code's server; responses are labelled only <b>Vins Code database</b>.</li>
              </ul>
            </div>
          </div>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
