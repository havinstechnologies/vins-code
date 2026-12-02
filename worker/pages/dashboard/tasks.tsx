import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Tasks — Code Init"
      page="tasks"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <span class="eyebrow">Tasks</span>
          <h1 class="page-title">Choose your tasks</h1>
          <p>Pick a track to start practising.</p>
        </div>
        <section class="page-body">
          <div class="workspace-grid tk-choice">
            <a class="workspace-card tk-card" href="/dashboard/tasks/static/">
              <span class="tk-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                  <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path>
                  <path d="M14 3v5h5"></path>
                  <path d="M9 13h6M9 17h4"></path>
                </svg>
              </span>
              <h3>Static</h3>
              <p>Static tasks.</p>
              <span class="workspace-card-link">Open <span aria-hidden="true">→</span></span>
            </a>
            {" "}
            <a class="workspace-card tk-card" href="/dashboard/tasks/dynamic/">
              <span class="tk-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                  <path d="M13 2 4 14h7l-1 8 9-12h-7z"></path>
                </svg>
              </span>
              <h3>Dynamic</h3>
              <p>Dynamic tasks.</p>
              <span class="workspace-card-link">Open <span aria-hidden="true">→</span></span>
            </a>
          </div>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
