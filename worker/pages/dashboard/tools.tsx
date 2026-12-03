import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Code Init authenticated AI engineering learning dashboard."
      title="Tools — Code Init"
      page="tools"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <h1 class="visually-hidden">Tools</h1>
        <h2 class="tools-sub tools-sub-first">Career &amp; AI <span class="tools-sub-tag">Available now</span></h2>
        <section class="tools-soon" aria-label="Career and AI tools">
          <a class="tool-mini tool-career tool-live" href="/dashboard/resume/">
            <span class="tool-icon tool-emoji" aria-hidden="true">📄</span>
            <div>
              <strong>AI Resume Builder</strong>
              <small>Create a strong resume with AI help.</small>
            </div>
            <span class="path-status">Available</span>
          </a>
          {" "}
          <a class="tool-mini tool-career tool-live" href="/dashboard/ats-job-match/">
            <span class="tool-icon tool-emoji" aria-hidden="true">💼</span>
            <div>
              <strong>Job Finder</strong>
              <small>Find jobs matched to your resume profile.</small>
            </div>
            <span class="path-status">Available</span>
          </a>
          {" "}
          <a class="tool-mini tool-career tool-live" href="/dashboard/ats-job-match/">
            <span class="tool-icon tool-emoji" aria-hidden="true">🎯</span>
            <div>
              <strong>ATS Score</strong>
              <small>Check how well your resume passes ATS filters.</small>
            </div>
            <span class="path-status">Available</span>
          </a>
          {" "}
          <a class="tool-mini tool-career tool-live" href="/dashboard/cli/">
            <span class="tool-icon tool-emoji" aria-hidden="true">⌨️</span>
            <div>
              <strong>Code Init CLI</strong>
              <small>Chat with the AI in your terminal — log in once, then ask anything.</small>
            </div>
            <span class="path-status">Available</span>
          </a>
          {" "}
          <a class="tool-mini tool-career tool-live" href="/dashboard/interview/">
            <span class="tool-icon tool-emoji" aria-hidden="true">🧑‍💼</span>
            <div>
              <strong>AI Interview</strong>
              <small>Practise mock interviews with an AI interviewer and get a score report.</small>
            </div>
            <span class="path-status">Available</span>
          </a>
          {" "}
          <a class="tool-mini tool-career tool-live" href="/dashboard/voice-assistant/">
            <span class="tool-icon tool-emoji" aria-hidden="true">🎙️</span>
            <div>
              <strong>AI Voice Assistant</strong>
              <small>Talk through code, cloud, DevOps, and solution ideas with Code Init AI.</small>
            </div>
            <span class="path-status">Available</span>
          </a>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
