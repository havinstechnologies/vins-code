import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

const Icon = ({ d }: { d: string[] }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">
    {d.map((path) => <path d={path}></path>)}
  </svg>
);
const ICONS = {
  play: ["M7 4v16l13-8z"],
  doc: ["M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z", "M14 3v5h5", "M9 13h6M9 17h4"],
  bolt: ["M13 2 4 14h7l-1 8 9-12h-7z"],
  code: ["m16 18 6-6-6-6", "m8 6-6 6 6 6"],
  bug: ["M8 2v4M16 2v4", "M9 9h6a3 3 0 0 1 3 3v3a6 6 0 0 1-12 0v-3a3 3 0 0 1 3-3z", "M3 13h3M18 13h3M4 20l2.5-2M20 20l-2.5-2"],
  quiz: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3", "M12 17h.01"],
  flag: ["M4 22V4", "M4 4h12l-2 4 2 4H4"],
};

// Filled in by /dashboard/tasks/tasks-hub.js once the student's progress has loaded.
const Stat = ({ id, label, of }: { id: string; label: string; of?: string }) => (
  <div class="tk-stat">
    <span class="tk-stat-label">{label}</span>
    <strong id={id}>—</strong>
    {of && <small id={`${id}-of`}>{of}</small>}
  </div>
);

const How = ({ icon, kind, title, text, points }: { icon: string[]; kind: string; title: string; text: string; points: string }) => (
  <li class={`tk-how-step tk-how-${kind}`}>
    <span class="tk-how-icon"><Icon d={icon} /></span>
    <strong>{title}</strong>
    <p>{text}</p>
    <span class="tk-pts">{points}</span>
  </li>
);

export default () => (
  <DashboardPage
      description="Practice Python with step-by-step static tasks and fresh AI-made dynamic tasks."
      title="Tasks — Vins Code"
      page="tasks"
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/dashboard/tasks/tasks-hub.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
      </>}
  >
      <div class="container">
        <div class="page-head">
          <span class="eyebrow">Tasks</span>
          <h1 class="page-title">Practice tasks</h1>
          <p>Learn Python by doing: write programs, fix broken ones and answer quick tests. Every step you finish earns points on the leaderboard.</p>
        </div>
        <section class="page-body tk-hub" id="tk-hub" data-state="loading" aria-busy="true">
          <a class="tk-continue" id="tk-continue" href="/dashboard/tasks/static/">
            <span class="tk-continue-icon"><Icon d={ICONS.play} /></span>
            <span class="tk-continue-copy">
              <span class="tk-continue-kicker" id="tk-continue-kicker">Static tasks</span>
              <strong id="tk-continue-title">Loading your progress…</strong>
              <span class="tk-continue-meta" id="tk-continue-meta"></span>
            </span>
            <span class="tk-continue-bar" aria-hidden="true"><span id="tk-continue-fill"></span></span>
            <span class="primary-action tk-continue-go"><span id="tk-continue-go">Open</span> <span aria-hidden="true">→</span></span>
          </a>

          <div class="tk-stats" aria-label="Your task progress">
            <Stat id="tk-points" label="Task points" />
            <Stat id="tk-steps" label="Steps done" of="of —" />
            <Stat id="tk-topics" label="Topics completed" of="of —" />
            <Stat id="tk-dynamic" label="Dynamic tasks solved" />
          </div>

          <h2 class="tk-section-title">Choose a track</h2>
          <div class="tk-tracks">
            <a class="workspace-card tk-card tk-track tk-track-static" href="/dashboard/tasks/static/">
              <span class="tk-track-top">
                <span class="tk-icon"><Icon d={ICONS.doc} /></span>
                <span class="tk-tag">Step by step</span>
              </span>
              <h3>Static tasks</h3>
              <p>The whole Python course as practice. Every topic is split into subtopics: write the code, fix the code and take a short test for each, then close the topic with a Day review.</p>
              <ul class="tk-facts">
                <li><strong id="tk-topic-count">60</strong> topics</li>
                <li><strong id="tk-step-count">1,000+</strong> steps</li>
                <li>Runs in your browser</li>
              </ul>
              <span class="tk-track-progress" aria-hidden="true"><span id="tk-static-fill"></span></span>
              <span class="workspace-card-link">Open static tasks <span aria-hidden="true">→</span></span>
            </a>
            {" "}
            <a class="workspace-card tk-card tk-track tk-track-dynamic" href="/dashboard/tasks/dynamic/">
              <span class="tk-track-top">
                <span class="tk-icon"><Icon d={ICONS.bolt} /></span>
                <span class="tk-tag">Made by AI</span>
              </span>
              <h3>Dynamic tasks</h3>
              <p>A brand-new task every time. Pick any Python topic, choose Write or Fix and a level, and get starter code, hints and the expected output to check your program against.</p>
              <ul class="tk-facts">
                <li>Any topic</li>
                <li>Easy · Medium · Hard</li>
                <li><strong>30</strong> points each</li>
              </ul>
              <span class="workspace-card-link">Open dynamic tasks <span aria-hidden="true">→</span></span>
            </a>
          </div>

          <h2 class="tk-section-title">How a static topic works</h2>
          <ol class="tk-how">
            <How icon={ICONS.code} kind="write" title="Write the code" text="Build a small program from clear instructions, run it, then submit." points="+10 pts" />
            <How icon={ICONS.bug} kind="fix" title="Fix the code" text="Find and fix the bugs in a program that doesn't work yet." points="+10 pts" />
            <How icon={ICONS.quiz} kind="test" title="Test" text="Quick multiple-choice questions on the subtopic. One try." points="+1 per answer" />
            <How icon={ICONS.flag} kind="review" title="Day review" text="Two bigger tasks and a 5-question quiz close the topic." points="up to +90 pts" />
          </ol>
        </section>
        <p class="dashboard-status" id="dashboard-status" role="status" aria-live="polite"></p>
      </div>
  </DashboardPage>
);
