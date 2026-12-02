import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Job Finder — Code Init"
      page="tools"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/job-finder/job-finder.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container jf">
        <a class="lab-back" href="/dashboard/tools/"><span aria-hidden="true">←</span> Tools</a>
        <div class="page-head">
          <span class="eyebrow">Career &amp; AI</span>
          <h1 class="page-title">Job Finder <span class="jf-quota" id="jf-quota"></span></h1>
          <p>Nothing to install. Pick your resume, paste a job, and get an instant match score, a cover letter, or a job-search plan. Prefer the terminal? Try the <a href="/dashboard/cli/">Code Init CLI</a>.</p>
        </div>
        <div class="jf-grid">
          <section class="jf-card" aria-labelledby="jf-in-title">
            <h2 id="jf-in-title">Your inputs</h2>
            <label for="jf-resume">Resume</label>
            {" "}
            <select id="jf-resume">
              <option>Loading your resumes…</option>
            </select>
            {" "}
            <label for="jf-profile">Profile the AI uses <small>(editable)</small></label>
            {" "}
            <textarea id="jf-profile" rows="6" maxlength="20000" placeholder="Loading…"></textarea>
            {" "}
            <label for="jf-job">Job description <small>(paste from LinkedIn / Naukri)</small></label>
            {" "}
            <textarea id="jf-job" rows="8" maxlength="12000" placeholder="Paste the job title, company and description here…"></textarea>
            <div class="jf-actions">
              <button type="button" class="lab-tool gx-primary" id="jf-match">🎯 Match score</button>
              {" "}
              <button type="button" class="lab-tool" id="jf-cover">✍️ Cover letter</button>
              {" "}
              <button type="button" class="lab-tool" id="jf-find">🔎 Find jobs</button>
            </div>
            <div class="jf-cover-opts" id="jf-cover-opts" hidden>
              <select id="jf-kind">
                <option value="cover">Cover letter</option>
                <option value="answer">Answer a question</option>
              </select>
              {" "}
              <select id="jf-tone">
                <option value="professional">Professional</option>
                <option value="friendly">Friendly</option>
                <option value="enthusiastic">Enthusiastic</option>
                <option value="concise">Concise</option>
              </select>
              {" "}
              <input id="jf-question" maxlength="600" placeholder="Question to answer (Answer mode)" hidden />
            </div>
          </section>
          <section class="jf-card jf-out" aria-labelledby="jf-out-title" aria-live="polite">
            <h2 id="jf-out-title">Result</h2>
            <div id="jf-result">
              <p class="jf-hint">Your result appears here.</p>
            </div>
          </section>
        </div>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
