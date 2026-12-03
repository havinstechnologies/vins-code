import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Vins Code authenticated AI engineering learning dashboard."
      title="Google Colab — Vins Code"
      page="practice"
      bodyClass="lab-page"
      footer={false}
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/practice-points.js"></script>
        <script src="/dashboard/colab/colab-page.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="lab-stage" id="lab-stage">
        <div class="lab-toolbar">
          <a class="lab-back" href="/dashboard/practice/"><span aria-hidden="true">←</span> Practice</a>
          <h1 class="lab-title">Google Colab</h1>
          <div class="lab-tools">
            <button class="lab-tool" type="button" data-colab-launch>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"></path>
              </svg>
              {" "}
              <span>Open full screen</span>
            </button>
          </div>
        </div>
        <section class="colab-launch" aria-labelledby="colab-heading">
          <div class="colab-card">
            <svg class="colab-logo" viewBox="0 0 48 24" width="72" height="36" aria-hidden="true" focusable="false">
              <circle cx="13" cy="12" r="9" fill="none" stroke="#f9ab00" stroke-width="5"></circle>
              <circle cx="35" cy="12" r="9" fill="none" stroke="#e8710a" stroke-width="5"></circle>
            </svg>
            <h2 id="colab-heading">Google Colab</h2>
            <p>Run Python notebooks in the cloud with free GPUs and save your work to Google Drive.</p>
            <button class="colab-primary" type="button" data-colab-launch>Launch Colab <span aria-hidden="true">↗</span></button>
            <p class="colab-status" id="colab-status" role="status" aria-live="polite"></p>
            <p class="colab-note">Google only lets Colab run on its own website, so it opens in a large window on top of this page. Close that window to come back here.</p>
            <a class="colab-alt" href="/dashboard/jupyter/">Prefer to stay on this page? Use Jupyter instead →</a>
          </div>
        </section>
      </div>
      <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
  </DashboardPage>
);
