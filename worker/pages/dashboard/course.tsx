import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Course — Code Init"
      page="course"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <span class="eyebrow" id="course-path">Course</span>
          <h1 class="page-title" id="course-title">Loading…</h1>
          <p id="course-summary"></p>
        </div>
        <section class="page-body" aria-labelledby="course-title">
          <article class="workspace-card">
            <div class="course-progress">
              <div class="course-progress-head">
                <strong id="course-progress-text">—</strong>
                <span id="course-progress-percent">0%</span>
              </div>
              <div class="readiness-bar">
                <span id="course-progress-bar" style="width:0%"></span>
              </div>
            </div>
            <ol class="lesson-list" id="lesson-list" aria-label="Lessons">
              <li class="list-empty">Loading lessons…</li>
            </ol>
            <div class="course-footer" id="course-footer" hidden>
              <p id="course-done-text">Course finished.</p>
              <a class="primary-action" id="certificate-link" href="/dashboard/certificate/">View your certificate <span aria-hidden="true">→</span></a>
            </div>
            <p class="card-status" id="course-status" role="status" aria-live="polite"></p>
          </article>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
