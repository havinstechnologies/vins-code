import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Activity — Code Init"
      page="activity"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/activity-plus.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <span class="eyebrow">Activity</span>
          <h1 class="page-title">Your activity</h1>
          <p>Everything you have done on this account, newest first.</p>
        </div>
        <section class="page-body">
          <article class="workspace-card" id="activity">
            <div class="workspace-card-head">
              <span class="workspace-card-icon" aria-hidden="true">◌</span>
              <span class="workspace-card-label">Activity</span>
            </div>
            <h3>What you have been doing</h3>
            <p>Your latest actions on this account.</p>
            <ol class="activity-feed" id="activity-feed" data-limit="50" aria-label="Your recent activity">
              <li class="list-empty">Loading…</li>
            </ol>
            <span class="activity-time" id="activity-time">Active now</span>
          </article>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
