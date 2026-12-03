import { h, Fragment } from "../../../jsx";
import { DashboardPage } from "../../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Vins Code authenticated AI engineering learning dashboard."
      title="Static tasks — Vins Code"
      page="tasks"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/tasks/static/static-tasks.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <a class="tk-back" href="/dashboard/tasks/">← All tasks</a>
          {" "}
          <span class="eyebrow">Tasks · Static</span>
          <h1 class="page-title">Static tasks</h1>
          <p>Python practice in 60 topics. Open a topic to practise each subtopic: write the code, fix the code, then a test. Finish with the Day review.</p>
        </div>
        <section class="page-body" id="st-app" aria-live="polite"></section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
