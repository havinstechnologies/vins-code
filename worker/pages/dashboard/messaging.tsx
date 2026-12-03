import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Vins Code authenticated AI engineering learning dashboard."
      title="Messaging — Vins Code"
      page="messaging"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <span class="eyebrow">Messaging</span>
          <h1 class="page-title">Messages</h1>
          <p>Turn on notifications to get Vins Code updates, and read the messages sent to this account.</p>
        </div>
        <section class="page-body messaging-grid">
          <article class="workspace-card">
            <h3>Notifications</h3>
            <p>Choose whether this browser shows Vins Code notifications.</p>
            <div class="profile-notify">
              <div>
                <strong>This browser</strong>
                <span data-notify-status>Checking…</span>
              </div>
              <button data-notify-toggle type="button" disabled>…</button>
            </div>
            <h4 class="messaging-subhead">Browsers with notifications on</h4>
            <ul class="device-list" id="device-list" aria-label="Browsers with notifications on">
              <li class="list-empty">Loading…</li>
            </ul>
            <p class="card-status" id="device-status" role="status" aria-live="polite"></p>
          </article>
          <article class="workspace-card">
            <h3>Message history</h3>
            <p>Messages received while Vins Code was open in this browser.</p>
            <ol class="message-list" id="message-list" aria-label="Messages received">
              <li class="list-empty">Loading…</li>
            </ol>
            <p class="card-status" id="message-status" role="status" aria-live="polite"></p>
          </article>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
