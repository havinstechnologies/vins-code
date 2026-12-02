import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Profile — Code Init"
      page="profile"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/profile/profile.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <section class="pf" id="pf" data-state="loading" aria-live="polite">
          <a class="pf-back" href="/dashboard/leaderboard/"><span aria-hidden="true">←</span> Leaderboard</a>
          <div class="pf-hero">
            <div class="pf-cover" aria-hidden="true"></div>
            <div class="pf-hero-body">
              <div class="pf-avatar-wrap" id="pf-avatar"></div>
              <div class="pf-id">
                <div class="pf-tags" id="pf-tags"></div>
                <h1 class="pf-name" id="pf-name">Loading profile…</h1>
                <p class="pf-status" id="pf-status"></p>
              </div>
              <div class="pf-actions" id="pf-actions"></div>
            </div>
          </div>
          <div class="pf-grid">
            <article class="pf-card">
              <div class="pf-card-head">
                <h2>Level</h2>
                <span id="pf-level-meta"></span>
              </div>
              <div class="pf-level" id="pf-level"></div>
            </article>
            <article class="pf-card">
              <div class="pf-card-head">
                <h2>Badges</h2>
                <span id="pf-badges-meta"></span>
              </div>
              <ul class="pf-badges" id="pf-badges" tabindex="0" aria-label="Badges (scroll sideways for more)"></ul>
            </article>
            <article class="pf-card pf-span-2" id="pf-compare-card" hidden>
              <div class="pf-card-head">
                <h2>You vs <span id="pf-compare-name"></span></h2>
                <span id="pf-compare-meta"></span>
              </div>
              <ul class="pf-compare" id="pf-compare"></ul>
            </article>
            <article class="pf-card pf-span-2" id="pf-private" hidden>
              <div class="pf-card-head">
                <h2>Account</h2>
                <span class="pf-lock">🔒 Only you can see this</span>
              </div>
              <dl class="pf-dl" id="pf-dl"></dl>
            </article>
          </div>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
