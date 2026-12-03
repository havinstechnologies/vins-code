import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Vins Code authenticated AI engineering learning dashboard."
      title="AI Resume Builder — Vins Code"
      page="tools"
      bodyClass="lab-page"
      footer={false}
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/resume/resume-sync.js"></script>
        <script src="/dashboard/resume/resume-page.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="lab-stage" id="lab-stage">
        <div class="lab-toolbar">
          <a class="lab-back" href="/dashboard/tools/"><span aria-hidden="true">←</span> Tools</a>
          <h1 class="lab-title">AI Resume Builder</h1>
          <div class="lab-tools">
            <span class="resume-sync" id="resume-sync" role="status" aria-live="polite" data-state="loading">Loading your resumes…</span>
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
        {/* Resume editor: static app in /ai-resume/ (source in ai-resume/source).
             resume-sync.js loads the resumes from the signed-in account first, then sets src. */}
        <iframe class="lab-frame" id="lab-frame" title="AI Resume Builder" data-src="/ai-resume/#/app/dashboard" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals" allow="clipboard-read; clipboard-write; fullscreen" allowfullscreen></iframe>
      </div>
      <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
  </DashboardPage>
);
