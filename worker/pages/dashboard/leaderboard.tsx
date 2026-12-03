import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Vins Code authenticated AI engineering learning dashboard."
      title="Leaderboard — Vins Code"
      page="leaderboard"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/leaderboard-plus.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <section class="leaderboard" id="leaderboard" aria-labelledby="leaderboard-title">
          <div class="leaderboard-head">
            <div>
              <div class="section-kicker">
                <span class="eyebrow">Batch leaderboard</span>
                <span class="section-count" id="online-count">0 online</span>
              </div>
              <h2 id="leaderboard-title">Who is leading today</h2>
            </div>
          </div>
          <div class="leaderboard-table-wrap">
            <table class="leaderboard-table">
              <thead>
                <tr>
                  <th scope="col">Rank</th>
                  <th scope="col">Learner</th>
                  <th scope="col">Points</th>
                  <th scope="col">Streak</th>
                  <th scope="col">Tasks</th>
                  <th scope="col">Practice</th>
                </tr>
              </thead>
              <tbody id="leaderboard-body">
                <tr>
                  <td colspan="6" class="leaderboard-empty">Loading leaderboard…</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
