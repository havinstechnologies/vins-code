import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Vins Code authenticated AI engineering learning dashboard."
      title="Certificate — Vins Code"
      page="certificate"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <span class="eyebrow">Certificate</span>
          <h1 class="page-title">Your certificate</h1>
          <p>Issued when every lesson in a course is finished. Use Print to save it as a PDF.</p>
        </div>
        <section class="page-body">
          <div class="certificate" id="certificate" hidden>
            <div class="certificate-inner">
              <img class="certificate-logo" src="/assets/vins-code-logo.png" alt="" />
              {" "}
              <span class="certificate-kicker">Certificate of completion</span>
              {" "}
              <strong class="certificate-name" id="certificate-name">—</strong>
              <p class="certificate-for">has completed the course</p>
              <strong class="certificate-course" id="certificate-course">—</strong>
              <p class="certificate-meta"><span id="certificate-date">—</span> · Vins Code · Learn. Build. Deploy. Innovate.</p>
            </div>
          </div>
          <p class="card-status" id="certificate-status" role="status" aria-live="polite">Loading…</p>
          <div class="certificate-actions" id="certificate-actions" hidden>
            <button class="primary-action" id="print-certificate" type="button">Print or save as PDF</button>
            {" "}
            <a class="secondary-action" href="/dashboard/">Back to dashboard</a>
          </div>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
