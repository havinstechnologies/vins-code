import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Courses — Code Init"
      page="courses"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <span class="eyebrow">Courses</span>
          <h1 class="page-title">Your courses</h1>
          <p>Work through the lessons at your own pace. Finish every lesson in a course to earn its certificate.</p>
        </div>
        <section class="course-grid" id="course-grid" aria-label="Courses">
          <p class="list-empty">Loading courses…</p>
        </section>
        <p class="card-status" id="course-status" role="status" aria-live="polite"></p>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
