import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init ATS score and job finder workspace."
      title={"ATS Score & Job Finder — Code Init"}
      page="tools"
      bodyClass="lab-page"
      footer={false}
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script src="/dashboard/ats-job-match/ats-job-match-page.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="lab-stage" id="ats-stage">
        <div class="lab-toolbar">
          <a class="lab-back" href="/dashboard/tools/"><span aria-hidden="true">←</span> Tools</a>
          <h1 class="lab-title">ATS Score &amp; Job Finder</h1>
          <div class="lab-tools">
            <button class="lab-tool" type="button" id="ats-fullscreen" aria-pressed="false">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"></path>
              </svg>
              {" "}
              <span id="ats-fullscreen-label">Full screen</span>
            </button>
          </div>
        </div>
        <iframe class="lab-frame" id="ats-frame" title="Resume ATS Check and Job Finder" src="https://ats-job-match.awscloud1211.workers.dev/" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads" allow="clipboard-read; clipboard-write; fullscreen" allowfullscreen></iframe>
      </div>
      <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
  </DashboardPage>
);
