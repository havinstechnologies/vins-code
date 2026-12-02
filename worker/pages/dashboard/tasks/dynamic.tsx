import { h, Fragment } from "../../../jsx";
import { DashboardPage } from "../../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Dynamic tasks — Code Init"
      page="tasks"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
        <script type="module" src="/dashboard/tasks/dynamic/dynamic-tasks.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <a class="tk-back" href="/dashboard/tasks/">← All tasks</a>
          {" "}
          <span class="eyebrow">Tasks · Dynamic</span>
          <h1 class="page-title">Dynamic tasks</h1>
          <p>Fresh Python tasks made by AI for any topic, on demand. Pick a topic, a type and a level, then write or fix the code. It runs right here in your browser.</p>
        </div>
        <section class="page-body" id="dt-app" aria-live="polite"></section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
