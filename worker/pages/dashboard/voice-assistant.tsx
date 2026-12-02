import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Talk with the Code Init AI Voice Assistant powered by Cloudflare and Google Gemini."
      title="AI Voice Assistant — Code Init"
      skip="Skip to voice assistant"
      gate="Checking your CodeInit session before opening the assistant."
      page="tools"
      bodyClass="lab-page voice-page"
      footer={false}
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/voice-assistant/voice-assistant.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="lab-stage va-stage">
        <div class="lab-toolbar">
          <a class="lab-back" href="/dashboard/tools/"><span aria-hidden="true">←</span> Tools</a>
          <h1 class="lab-title">AI Voice Assistant</h1>
          <div class="lab-tools">
            <span class="va-quota" id="va-quota" aria-label="Gemini requests remaining"></span>
            {" "}
            <button class="lab-tool" id="va-new" type="button">New conversation</button>
          </div>
        </div>
        <div class="va-voice-shell">
          <section class="va-orb-stage" aria-labelledby="va-status">
            <button class="va-orb-button" id="va-start" type="button" aria-label="Start voice assistant" disabled>
              <span class="va-orb" id="va-orb" data-state="idle" aria-hidden="true">
                <i></i>
                <i></i>
                <i></i>
                <b></b>
              </span>
              {" "}
              <strong id="va-orb-label">Start</strong>
            </button>
            <h2 id="va-status" role="status" aria-live="polite">Connecting to Gemini…</h2>
            <p class="va-caption" id="va-caption" aria-live="polite">One tap starts a private voice session.</p>
            <div class="va-session-state" id="va-session-state" hidden>
              <span id="va-mic-state"><i aria-hidden="true"></i> Microphone ready</span>
              {" "}
              <span id="va-screen-state"><i aria-hidden="true"></i> Screen not shared</span>
              {" "}
              <span id="va-workspace-state" hidden></span>
            </div>
            <button class="lab-tool va-allow-screen" id="va-allow-screen" type="button" hidden>Allow screen sharing</button>
            <section class="va-action" id="va-action" role="status" aria-live="polite" hidden>
              <div>
                <strong>Say “yes” to confirm</strong>
                <span id="va-action-text"></span>
              </div>
              <button class="lab-tool" id="va-action-cancel" type="button">No</button>
              {" "}
              <button class="lab-tool va-action-confirm" id="va-action-confirm" type="button">Yes</button>
            </section>
            <div class="va-session-actions" id="va-session-actions" hidden>
              <button class="lab-tool" id="va-stop-share" type="button" disabled>Stop screen</button>
              {" "}
              <button class="lab-tool va-stop-session" id="va-stop-session" type="button">End session</button>
            </div>
            <details class="va-settings-drawer">
              <summary>Voice settings</summary>
              <div class="va-settings">
                <label>API tag <select id="va-tag"><option value="vardan">vardan</option><option value="veera" selected>veera</option><option value="abi">abi</option></select> </label>
                {" "}
                <label>Google model <select id="va-model" disabled><option>Loading…</option></select></label>
                {" "}
                <label>Voice <select id="va-voice"><option value="">System default</option></select></label>
                {" "}
                <label>Speech speed <select id="va-rate"><option value="0.9">Relaxed</option><option value="1" selected>Natural</option><option value="1.1">Quick</option></select></label>
              </div>
            </details>
            <video id="va-screen" autoplay muted playsinline hidden></video>
            <div class="visually-hidden" id="va-live" role="log" aria-live="polite" aria-label="Voice assistant activity"></div>
          </section>
          <p class="va-privacy">Start requests microphone and screen permission up front. The assistant sends a compressed screenshot only after you say “see my screen.” Screenshots are processed through the authenticated Cloudflare Worker by Google Gemini and are not stored. Say things like “open tasks”, “click Start”, “type hello in search” or “select Hard in level”: CodeInit pages open in a workspace window that the assistant can click, type and choose in while you keep talking (allow pop-ups for this site). Steps that delete, sign out, reset or pay wait for your “yes”. Other websites can be opened and searched, but browsers don’t let any site click inside them.</p>
        </div>
      </div>
      <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
  </DashboardPage>
);
