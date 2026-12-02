import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Dashboard — Code Init"
      page="overview"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/insights.js"></script>
        <script type="module" src="/dashboard/readiness.js"></script>
        <script type="module" src="/dashboard/rank-medal.js"></script>
        <script type="module" src="/dashboard/extra-points.js"></script>
        <script type="module" src="/dashboard/activity-plus.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <section class="welcome" id="overview" aria-labelledby="dashboard-title">
          <div class="welcome-copy">
            <span class="eyebrow" id="greeting-label">Your learning workspace</span>
            <h1 id="dashboard-title">Welcome back, <span id="user-name">Engineer.</span></h1>
            <p>Move from AI concepts to production systems with a focused path. Pick what you want to learn next, then keep your current direction close at hand.</p>
            <div class="hero-actions">
              <a class="primary-action" id="continue-learning" href="/dashboard/tasks/">
                <span id="continue-label">Choose your learning path</span>
                {" "}
                <span aria-hidden="true">→</span>
              </a>
              {" "}
              <a class="primary-action" href="/dashboard/tasks/">Go to tasks <span aria-hidden="true">→</span></a>
            </div>
            <div class="identity-line"><span class="live-dot" aria-hidden="true"></span>Signed in as <strong id="user-email">your account</strong></div>
          </div>
          <aside class="system-panel score-panel" aria-labelledby="score-title">
            <div class="system-title">
              <span id="score-title">Total points</span>
              <span id="progress-rank">Rank —</span>
            </div>
            <p class="score-total">
              <span id="progress-points">—</span>
              <small>points</small>
            </p>
            <p class="score-breakdown" id="progress-points-detail">Loading your points…</p>
            <p class="score-static" id="score-static" hidden><a href="/dashboard/tasks/static/">Static tasks: <b id="score-static-points">0</b></a> · <a href="/dashboard/tasks/dynamic/">Dynamic tasks: <b id="score-play-points">0</b></a> · <a href="/dashboard/practice/">Practice: <b id="score-practice-points">0</b></a> · included in your total</p>
            <div class="score-streak">
              <div class="score-streak-head">
                <span>Platform streak</span>
                {" "}
                <strong id="score-streak">—</strong>
              </div>
              <ol class="streak-week" id="streak-week" aria-label="Days you used the platform this week"></ol>
              <p class="score-streak-best" id="progress-streak-best">Best —</p>
            </div>
          </aside>
        </section>
        <section class="progress-panel" id="progress" aria-labelledby="progress-title">
          <div class="progress-head">
            <h2 id="progress-title">Your progress</h2>
          </div>
          <dl class="progress-grid">
            <div class="progress-tile progress-tile-points">
              <dt>Total points</dt>
              <dd id="progress-points-tile">—</dd>
              <small id="progress-points-detail-tile">—</small>
            </div>
            <div class="progress-tile">
              <dt>Current streak</dt>
              <dd id="progress-streak">—</dd>
              <small>days in a row</small>
            </div>
            <div class="progress-tile">
              <dt>Badges earned</dt>
              <dd id="progress-badges">—</dd>
              <small>of 8 badges</small>
            </div>
            <div class="progress-tile">
              <dt>Practice problems</dt>
              <dd id="progress-practice">—</dd>
              <small>solved</small>
            </div>
            <div class="progress-tile" hidden>
              <dt>Tasks pending</dt>
              <dd id="progress-pending">—</dd>
              <small>to do</small>
            </div>
            <div class="progress-tile" hidden>
              <dt>Tasks completed</dt>
              <dd id="progress-done">—</dd>
              <small id="progress-done-rate">—</small>
            </div>
            <div class="progress-tile progress-tile-points progress-tile-static">
              <dt>Static tasks</dt>
              <dd id="static-points-tile">—</dd>
              <small id="static-points-detail">points</small>
            </div>
            <div class="progress-tile progress-tile-points">
              <dt>Dynamic tasks</dt>
              <dd id="dynamic-points-tile">—</dd>
              <small id="dynamic-points-detail">30 points per task solved</small>
            </div>
            <div class="progress-tile progress-tile-points">
              <dt>Practice points</dt>
              <dd id="practice-points-tile">—</dd>
              <small id="practice-points-detail">50 points a day for practising</small>
            </div>
          </dl>
        </section>
        <section class="insight-grid" aria-label="Your progress over time and placement readiness">
          <article class="insight-card">
            <div class="insight-head">
              <h2>Last 14 days</h2>
              <span id="chart-total">—</span>
            </div>
            <div class="chart" id="activity-chart" role="img" aria-label="Your activity over the last 14 days"></div>
            <p class="chart-legend"><span class="chart-key"></span>Actions each day · <span id="chart-best">—</span></p>
          </article>
          <article class="insight-card readiness-card">
            <div class="insight-head">
              <h2>Placement readiness</h2>
              <span id="readiness-level">—</span>
            </div>
            <div class="readiness-body">
              <div class="readiness-ring" id="readiness-ring" role="img" aria-label="Placement readiness score"></div>
              <ul class="readiness-parts" id="readiness-parts" aria-label="What makes up your score"></ul>
            </div>
            <p class="readiness-next" id="readiness-next">—</p>
          </article>
        </section>
        <section class="insights" id="insights" data-state="loading" aria-labelledby="insights-title">
          <div class="ins-top">
            <div>
              <span class="eyebrow">Analytics</span>
              <h2 id="insights-title">Your insights</h2>
            </div>
            <span class="ins-updated" data-insights-updated>Loading your data…</span>
          </div>
          <div class="ins-kpis" data-chart="kpis">
            <div class="ins-skeleton"></div>
          </div>
          <div class="ins-grid">
            <article class="ins-card ins-span-2">
              <div class="ins-card-head">
                <h3>Activity heatmap</h3>
                <span class="ins-meta" data-meta="heatmap">—</span>
              </div>
              <div class="ins-body" data-chart="heatmap">
                <div class="ins-skeleton"></div>
              </div>
            </article>
            <article class="ins-card ">
              <div class="ins-card-head">
                <h3>Weekly goal</h3>
                <span class="ins-meta" data-meta="goal">—</span>
              </div>
              <div class="ins-body" data-chart="goal">
                <div class="ins-skeleton"></div>
              </div>
            </article>
            <article class="ins-card ins-span-2">
              <div class="ins-card-head">
                <h3>Daily activity</h3>
                <span class="ins-meta" data-meta="trend">—</span>
                <div class="ins-range" role="group" aria-label="Trend range">
                  <button type="button" data-range="7" aria-pressed="false">7D</button>
                  <button type="button" data-range="30" aria-pressed="true">30D</button>
                  <button type="button" data-range="90" aria-pressed="false">90D</button>
                </div>
              </div>
              <div class="ins-body" data-chart="trend">
                <div class="ins-skeleton"></div>
              </div>
            </article>
            <article class="ins-card ">
              <div class="ins-card-head">
                <h3>Activity mix</h3>
                <span class="ins-meta" data-meta="mix">—</span>
              </div>
              <div class="ins-body" data-chart="mix">
                <div class="ins-skeleton"></div>
              </div>
            </article>
            <article class="ins-card ">
              <div class="ins-card-head">
                <h3>Time of day</h3>
                <span class="ins-meta" data-meta="hours">—</span>
              </div>
              <div class="ins-body" data-chart="hours">
                <div class="ins-skeleton"></div>
              </div>
            </article>
            <article class="ins-card ">
              <div class="ins-card-head">
                <h3>Day of week</h3>
                <span class="ins-meta" data-meta="weekday">—</span>
              </div>
              <div class="ins-body" data-chart="weekday">
                <div class="ins-skeleton"></div>
              </div>
            </article>
            <article class="ins-card ">
              <div class="ins-card-head">
                <h3>Devices</h3>
                <span class="ins-meta" data-meta="devices">—</span>
              </div>
              <div class="ins-body" data-chart="devices">
                <div class="ins-skeleton"></div>
              </div>
            </article>
            <article class="ins-card ins-span-2">
              <div class="ins-card-head">
                <h3>Where you stand</h3>
                <span class="ins-meta" data-meta="rank">—</span>
              </div>
              <div class="ins-body" data-chart="rank">
                <div class="ins-skeleton"></div>
              </div>
            </article>
            <article class="ins-card ">
              <div class="ins-card-head">
                <h3>Python workspace</h3>
                <span class="ins-meta" data-meta="python">—</span>
              </div>
              <div class="ins-body" data-chart="python">
                <div class="ins-skeleton"></div>
              </div>
            </article>
          </div>
        </section>
        <section class="announcements" id="announcements" aria-label="Announcements" hidden></section>
        <section class="page-body">
          <article class="workspace-card" id="activity">
            <div class="workspace-card-head">
              <span class="workspace-card-icon" aria-hidden="true">◌</span>
              <span class="workspace-card-label">Activity</span>
            </div>
            <h3>Recent activity</h3>
            <p>Your latest actions on this account.</p>
            <ol class="activity-feed" id="activity-feed" data-limit="5" aria-label="Your recent activity">
              <li class="list-empty">Loading…</li>
            </ol>
            <div class="card-footer">
              <span class="activity-time" id="activity-time">Active now</span>
            </div>
          </article>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
