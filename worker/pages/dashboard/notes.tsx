import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Vins Code authenticated AI engineering learning dashboard."
      title="Notes — Vins Code"
      page="notes"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/notes/notes.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head nt-head">
          <div>
            <div class="section-kicker">
              <span class="eyebrow">Notes</span>
              <span class="section-count" id="nt-count">0 notes</span>
            </div>
            <h1 class="page-title">Notes &amp; resources</h1>
            <p>FDE Python practice notes, straight from the course's GitHub repo. New notebooks show up here as soon as they're pushed.</p>
          </div>
        </div>
        <div class="nt-controls">
          <label class="lbp-search">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7"></circle>
              <path d="m20 20-3.5-3.5"></path>
            </svg>
            {" "}
            <span class="visually-hidden">Search notes</span>
            <input id="nt-search" type="search" placeholder="Search notes" autocomplete="off" />
          </label>
          <div class="nt-cats" id="nt-cats" role="group" aria-label="Filter by category"></div>
        </div>
        <section class="nt-grid" id="nt-grid" aria-live="polite">
          <div class="nt-skel"></div>
          <div class="nt-skel"></div>
          <div class="nt-skel"></div>
        </section>
        <dialog class="nt-dialog" id="nt-dialog" aria-labelledby="nt-d-title">
          <article class="nt-d-card">
            <button class="nt-d-close" type="button" aria-label="Close">×</button>
            {" "}
            <span class="nt-chip nt-d-cat"></span>
            <h2 class="nt-d-title" id="nt-d-title"></h2>
            <small class="nt-d-meta"></small>
            <div class="nt-d-body"></div>
            <div class="nt-d-files"></div>
          </article>
        </dialog>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
