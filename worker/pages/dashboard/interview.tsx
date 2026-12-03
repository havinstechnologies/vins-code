import { h, Fragment } from "../../jsx";
import { DashboardPage } from "../../layouts/dashboard";

export default () => (
  <DashboardPage
      description="Practise job interviews with an AI interviewer on Vins Code."
      title="AI Interview — Vins Code"
      gate="Checking your Vins Code session before opening the interview room."
      page="tools"
      head={<>
        <link rel="modulepreload" href="/dashboard/interview/interview.js" />
        <link rel="modulepreload" href="/dashboard/interview/toon.js" />
        <link rel="modulepreload" href="/shared/account-store.js" />
        <link rel="modulepreload" href="/dashboard/notes/notes-shared.js" />
        <link rel="modulepreload" href="https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js" crossorigin />
        <link rel="modulepreload" href="https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js" crossorigin />
        <link rel="modulepreload" href="https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js" crossorigin />
        <link rel="preconnect" href="https://vins-code-jobfinder.havinstechnologies.workers.dev" crossorigin />
      </>}
      scripts={<>
        <script type="module" src="/dashboard/dashboard.js"></script>
        <script type="module" src="/dashboard/avatar-nav.js"></script>
        <script type="module" src="/shared/session-limit.js"></script>
        <script type="module" src="/dashboard/interview/interview.js"></script>
      </>}
  >
      <div class="container">
        <a class="iv-back" href="/dashboard/tools/"><span aria-hidden="true">←</span> Tools</a>
        <div class="page-head">
          <span class="eyebrow">AI Interview</span>
          <h1 class="page-title">Practise your interview</h1>
          <p>An AI interviewer asks real questions for the role you want, one at a time. You answer out loud, like a real interview, and get a score and a model answer for each one, plus a full report at the end.</p>
        </div>
        {/* 1. Setup */}
        <section class="iv-setup" id="iv-setup" aria-labelledby="iv-setup-title">
          <div class="iv-card">
            <h2 id="iv-setup-title" class="iv-h">Set up your interview</h2>
            <div class="iv-step" data-step="1">
              <span class="iv-step-n" aria-hidden="true">1</span>
              <div class="iv-step-body">
                <label class="iv-legend" for="iv-role">Role</label>
                <div class="iv-select">
                  <select id="iv-role">
                    <option value="" selected disabled>Choose the role you're interviewing for…</option>
                  </select>
                </div>
                <input class="iv-input" id="iv-role-custom" type="text" maxlength="60" placeholder="Type a role, e.g. Backend Developer (Node.js)" hidden />
              </div>
            </div>
            <div class="iv-step" data-step="2" hidden>
              <span class="iv-step-n" aria-hidden="true">2</span>
              <fieldset class="iv-field iv-step-body">
                <legend>Experience</legend>
                <div class="iv-seg" id="iv-level" role="radiogroup" aria-label="Experience">
                  <button type="button" role="radio" data-value="fresher" aria-checked="false">Fresher</button>
                  {" "}
                  <button type="button" role="radio" data-value="junior" aria-checked="false">1–2 yrs</button>
                  {" "}
                  <button type="button" role="radio" data-value="mid" aria-checked="false">3–5 yrs</button>
                </div>
              </fieldset>
            </div>
            <div class="iv-step" data-step="3" hidden>
              <span class="iv-step-n" aria-hidden="true">3</span>
              <fieldset class="iv-field iv-step-body">
                <legend>Interview type</legend>
                <div class="iv-seg" id="iv-type" role="radiogroup" aria-label="Interview type">
                  <button type="button" role="radio" data-value="technical" aria-checked="false">Technical</button>
                  {" "}
                  <button type="button" role="radio" data-value="behavioural" aria-checked="false">HR</button>
                  {" "}
                  <button type="button" role="radio" data-value="mixed" aria-checked="false">Mixed</button>
                </div>
              </fieldset>
            </div>
            <div class="iv-step" data-step="4" hidden>
              <span class="iv-step-n" aria-hidden="true">4</span>
              <fieldset class="iv-field iv-step-body">
                <legend>Questions</legend>
                <div class="iv-seg iv-seg-wrap" id="iv-count" role="radiogroup" aria-label="Number of questions">
                  <button type="button" role="radio" data-value="5" aria-checked="false">5</button>
                  {" "}
                  <button type="button" role="radio" data-value="10" aria-checked="false">10</button>
                  {" "}
                  <button type="button" role="radio" data-value="15" aria-checked="false">15</button>
                  {" "}
                  <button type="button" role="radio" data-value="20" aria-checked="false">20</button>
                  {" "}
                  <button type="button" role="radio" data-value="25" aria-checked="false">25</button>
                  {" "}
                  <button type="button" role="radio" data-value="30" aria-checked="false">30</button>
                </div>
                <small class="iv-muted iv-estimate" id="iv-estimate"></small>
              </fieldset>
            </div>
            <div class="iv-step iv-step-last" data-step="5" hidden>
              <span class="iv-step-n" aria-hidden="true">✓</span>
              <div class="iv-step-body">
                <label class="iv-field" for="iv-focus">
                  <span class="iv-legend">Focus topics <small>(optional)</small></span>
                  {" "}
                  <input class="iv-input" id="iv-focus" type="text" maxlength="120" placeholder="e.g. OOP, SQL joins, Docker, RAG" />
                </label>
                <p class="iv-mic-note" id="iv-mic-note">🎙️ This is a spoken interview: the interviewer talks to you and you answer with your voice. Allow the microphone when your browser asks.</p>
                <div class="iv-actions">
                  <button class="primary-action" type="button" id="iv-start">Start interview <span aria-hidden="true">→</span></button>
                  {" "}
                  <span class="iv-muted" id="iv-start-note"></span>
                </div>
              </div>
            </div>
          </div>
          <div class="iv-card iv-past" id="iv-past" hidden>
            <h2 class="iv-h">Past interviews</h2>
            <ul class="iv-past-list" id="iv-past-list"></ul>
          </div>
        </section>
        {/* 2. Interview room */}
        <section class="iv-room" id="iv-room" hidden aria-label="Interview">
          <div class="iv-room-top">
            <span class="iv-progress-label" id="iv-progress-label">Question 1 of 5</span>
            {" "}
            <span class="iv-timer" id="iv-timer" aria-label="Time on this question">0:00</span>
            {" "}
            <button class="iv-ghost" type="button" id="iv-quit">End interview</button>
          </div>
          <div class="iv-progress" aria-hidden="true">
            <span id="iv-progress-bar"></span>
          </div>
          <div class="iv-card iv-stage" id="iv-stage">
            <span class="iv-particles" aria-hidden="true">
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
            </span>
            <div class="iv-toon-wrap">
              <svg class="iv-toon" id="iv-toon" data-state="idle" viewBox="0 0 200 220" role="img" aria-label="Cartoon AI interviewer">
                <defs>
                  <radialGradient id="cz-glow" cx="50%" cy="45%" r="55%">
                    <stop offset="0" stop-color="#74d8ff" stop-opacity=".35"></stop>
                    <stop offset="1" stop-color="#74d8ff" stop-opacity="0"></stop>
                  </radialGradient>
                  {" "}
                  <linearGradient id="cz-jacket" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#77d8ff"></stop>
                    <stop offset="1" stop-color="#44caff"></stop>
                  </linearGradient>
                  {" "}
                  <radialGradient id="cz-skin" cx="42%" cy="38%" r="70%">
                    <stop offset="0" stop-color="#d4f3ff"></stop>
                    <stop offset="1" stop-color="#b3e9ff"></stop>
                  </radialGradient>
                  {" "}
                  <g id="cz-palm">
                    <rect x="-8" y="-14" width="16" height="14.5" rx="6"></rect>
                    <rect x="-8.2" y="-23" width="3.9" height="12" rx="1.95"></rect>
                    <rect x="-4.1" y="-25.5" width="3.9" height="14" rx="1.95"></rect>
                    <rect x="0" y="-24.5" width="3.9" height="13" rx="1.95"></rect>
                    <rect x="4.1" y="-21.5" width="3.7" height="10" rx="1.85"></rect>
                    <rect x="-13.5" y="-13" width="4.4" height="10.5" rx="2.2" transform="rotate(-38 -9.5 -3.5)"></rect>
                  </g>
                  {" "}
                  <g id="cz-fist">
                    <rect x="-8.5" y="-17" width="17" height="17.5" rx="6.5"></rect>
                    <rect x="-10.5" y="-12" width="5" height="9" rx="2.5"></rect>
                  </g>
                  {" "}
                  <g id="cz-thumbup">
                    <rect x="-8.5" y="-15" width="17" height="15.5" rx="6"></rect>
                    <rect x="-7.5" y="-29" width="6.6" height="17" rx="3.3"></rect>
                  </g>
                  {" "}
                  <clipPath id="cz-clip">
                    <rect x="-20" y="-20" width="240" height="242"></rect>
                  </clipPath>
                </defs>
                {" "}
                <g class="cz-aura-l">
                  <circle class="cz-aura" cx="100" cy="100" r="98" fill="url(#cz-glow)"></circle>
                </g>
                {" "}
                <g class="cz-listen" fill="none" stroke="#ff7eb6" stroke-width="4" stroke-linecap="round">
                  <path d="M168 78 q10 14 0 28"></path>
                  <path d="M178 70 q16 22 0 44"></path>
                </g>
                {" "}
                <g class="cz-think" fill="#ffbcd9">
                  <circle cx="150" cy="40" r="5"></circle>
                  <circle cx="164" cy="28" r="7"></circle>
                  <circle cx="182" cy="14" r="9"></circle>
                </g>
                {" "}
                <g class="cz-sparks" fill="#ffbcd9">
                  <path d="M30 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"></path>
                  <path d="M172 60 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z"></path>
                  <path d="M40 140 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"></path>
                  <path d="M160 130 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"></path>
                </g>
                {" "}
                <g clip-path="url(#cz-clip)">
                  <g class="cz-body">
                    <path d="M28 222 C30 176 64 154 100 154 C136 154 170 176 172 222 Z" fill="url(#cz-jacket)"></path>
                    {" "}
                    <path d="M58 222 C62 196 70 180 84 168 M142 222 C138 196 130 180 116 168" fill="none" stroke="#19beff" stroke-width="2" opacity=".6"></path>
                    {" "}
                    <path d="M84 156 L100 182 L116 156 Z" fill="#fff6eb"></path>
                    {" "}
                    <path d="M96 166 L104 166 L107 200 L100 208 L93 200 Z" fill="#1f140c"></path>
                    {" "}
                    <rect x="88" y="132" width="24" height="26" rx="10" fill="#abe7ff"></rect>
                    {" "}
                    <g class="cz-head">
                      <circle cx="48" cy="96" r="11" fill="#eab48a"></circle>
                      <circle cx="152" cy="96" r="11" fill="#eab48a"></circle>
                      {" "}
                      <circle cx="100" cy="92" r="52" fill="url(#cz-skin)"></circle>
                      {" "}
                      <path class="cz-hair" d="M48 88 C46 50 72 34 100 34 C132 34 156 52 152 90 C146 70 132 60 116 62 C104 64 92 56 86 50 C80 62 64 70 48 88 Z" fill="#3a2416"></path>
                      {" "}
                      <g class="cz-face">
                        <g class="cz-brows" stroke="#3a2416" stroke-width="4" stroke-linecap="round" fill="none">
                          <path class="cz-brow-l" d="M68 74 q10 -6 20 0"></path>
                          <path class="cz-brow-r" d="M112 74 q10 -6 20 0"></path>
                        </g>
                        {" "}
                        <g class="cz-eyes" fill="#2a1a10">
                          <circle cx="78" cy="92" r="5.5"></circle>
                          <circle cx="122" cy="92" r="5.5"></circle>
                          {" "}
                          <circle cx="80" cy="90" r="1.6" fill="#fff"></circle>
                          <circle cx="124" cy="90" r="1.6" fill="#fff"></circle>
                        </g>
                        {" "}
                        <g class="cz-glasses" fill="none" stroke="#2a1a10" stroke-width="3">
                          <rect x="62" y="80" width="32" height="24" rx="9" fill="rgba(255,255,255,.08)"></rect>
                          <rect x="106" y="80" width="32" height="24" rx="9" fill="rgba(255,255,255,.08)"></rect>
                          <path d="M94 90 h12"></path>
                        </g>
                        {" "}
                        <circle class="cz-cheek" cx="66" cy="112" r="7" fill="#ff8a7a" opacity=".35"></circle>
                        <circle class="cz-cheek" cx="134" cy="112" r="7" fill="#ff8a7a" opacity=".35"></circle>
                        {" "}
                        <path class="cz-smile" d="M84 118 q16 14 32 0" fill="none" stroke="#0094ce" stroke-width="4" stroke-linecap="round"></path>
                        {" "}
                        <g class="cz-talk">
                          <ellipse cx="100" cy="122" rx="13" ry="9" fill="#006a94"></ellipse>
                          {" "}
                          <ellipse cx="100" cy="127" rx="7" ry="3.5" fill="#ff8a7a"></ellipse>
                          {" "}
                          <rect x="91" y="113.5" width="18" height="3.5" rx="1.5" fill="#fff"></rect>
                        </g>
                      </g>
                      {" "}
                      <path d="M150 104 q14 18 -10 30" fill="none" stroke="#2a1a10" stroke-width="3" stroke-linecap="round"></path>
                      {" "}
                      <circle cx="138" cy="135" r="5" fill="#2a1a10"></circle>
                    </g>
                    {" "}
                    <g class="cz-arm cz-arm-l" fill="none" stroke-linecap="round">
                      <path class="cz-arm-o" stroke="#03b7ff" stroke-width="19" d="M54 176 Q44 210 46 244"></path>
                      <path class="cz-arm-f" stroke="#72d7ff" stroke-width="15" d="M54 176 Q44 210 46 244"></path>
                    </g>
                    {" "}
                    <g class="cz-arm cz-arm-r" fill="none" stroke-linecap="round">
                      <path class="cz-arm-o" stroke="#03b7ff" stroke-width="19" d="M146 176 Q156 210 154 244"></path>
                      <path class="cz-arm-f" stroke="#72d7ff" stroke-width="15" d="M146 176 Q156 210 154 244"></path>
                    </g>
                    {" "}
                    <g class="cz-hand cz-hand-l" data-shape="open" transform="translate(46 244) rotate(180) scale(-1 1)">
                      <rect class="cz-cuff" fill="#fff6eb" stroke="#d9c7b4" stroke-width="1" x="-9" y="-2" width="18" height="7" rx="3.5"></rect>
                      {" "}
                      <g class="cz-h-open">
                        <use href="#cz-palm" class="cz-h-line" fill="#c2eeff" stroke="#b9784f" stroke-width="2.6" stroke-linejoin="round"></use>
                        <use href="#cz-palm" fill="#c2eeff"></use>
                      </g>
                      {" "}
                      <g class="cz-h-fist">
                        <use href="#cz-fist" class="cz-h-line" fill="#c2eeff" stroke="#b9784f" stroke-width="2.6" stroke-linejoin="round"></use>
                        <use href="#cz-fist" fill="#c2eeff"></use>
                        <path class="cz-h-crease" fill="none" stroke="#c98d66" stroke-width="1.3" stroke-linecap="round" d="M-3.6 -16 v4.5 M.4 -16.4 v5 M4.4 -16 v4.5"></path>
                      </g>
                      {" "}
                      <g class="cz-h-thumb">
                        <use href="#cz-thumbup" class="cz-h-line" fill="#c2eeff" stroke="#b9784f" stroke-width="2.6" stroke-linejoin="round"></use>
                        <use href="#cz-thumbup" fill="#c2eeff"></use>
                        <path class="cz-h-crease" fill="none" stroke="#c98d66" stroke-width="1.3" stroke-linecap="round" d="M-5 -10.5 h10 M-5 -6 h10"></path>
                      </g>
                    </g>
                    {" "}
                    <g class="cz-hand cz-hand-r" data-shape="open" transform="translate(154 244) rotate(180)">
                      <rect class="cz-cuff" fill="#fff6eb" stroke="#d9c7b4" stroke-width="1" x="-9" y="-2" width="18" height="7" rx="3.5"></rect>
                      {" "}
                      <g class="cz-h-open">
                        <use href="#cz-palm" class="cz-h-line" fill="#c2eeff" stroke="#b9784f" stroke-width="2.6" stroke-linejoin="round"></use>
                        <use href="#cz-palm" fill="#c2eeff"></use>
                      </g>
                      {" "}
                      <g class="cz-h-fist">
                        <use href="#cz-fist" class="cz-h-line" fill="#c2eeff" stroke="#b9784f" stroke-width="2.6" stroke-linejoin="round"></use>
                        <use href="#cz-fist" fill="#c2eeff"></use>
                        <path class="cz-h-crease" fill="none" stroke="#c98d66" stroke-width="1.3" stroke-linecap="round" d="M-3.6 -16 v4.5 M.4 -16.4 v5 M4.4 -16 v4.5"></path>
                      </g>
                      {" "}
                      <g class="cz-h-thumb">
                        <use href="#cz-thumbup" class="cz-h-line" fill="#c2eeff" stroke="#b9784f" stroke-width="2.6" stroke-linejoin="round"></use>
                        <use href="#cz-thumbup" fill="#c2eeff"></use>
                        <path class="cz-h-crease" fill="none" stroke="#c98d66" stroke-width="1.3" stroke-linecap="round" d="M-5 -10.5 h10 M-5 -6 h10"></path>
                      </g>
                    </g>
                  </g>
                </g>
              </svg>
              {" "}
              <span class="iv-toon-status" id="iv-toon-status">Getting ready…</span>
            </div>
            <div class="iv-bubble">
              <div class="iv-bubble-head">
                <small id="iv-topic">AI Interviewer</small>
                {" "}
                <button class="iv-ghost iv-speak" type="button" id="iv-speak" aria-label="Hear the question again" title="Hear again">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M11 5 6 9H2v6h4l5 4z"></path>
                    <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"></path>
                  </svg>
                </button>
              </div>
              <p class="iv-question" id="iv-question" aria-live="polite"></p>
            </div>
          </div>
          <div class="iv-card iv-answer-card" id="iv-answer-card">
            <div class="iv-voice">
              <button class="iv-mic-big" type="button" id="iv-mic" aria-pressed="false" aria-describedby="iv-mic-label">
                <span class="iv-mic-rings" aria-hidden="true">
                  <i></i>
                  <i></i>
                </span>
                {" "}
                <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="9" y="2" width="6" height="12" rx="3"></rect>
                  <path d="M5 10a7 7 0 0 0 14 0M12 17v5"></path>
                </svg>
              </button>
              <div class="iv-voice-text">
                <strong id="iv-mic-label">Tap the mic and answer out loud</strong>
                <div class="iv-wave" id="iv-wave" aria-hidden="true"></div>
                <div class="iv-transcript" id="iv-transcript" aria-live="polite">
                  <span class="iv-placeholder">Your words will appear here as you speak…</span>
                </div>
                <div class="iv-autosend" id="iv-autosend" hidden>
                  <span class="iv-autosend-bar">
                    <i></i>
                  </span>
                  <small id="iv-autosend-text">Sending your answer…</small>
                </div>
              </div>
            </div>
            <div class="iv-answer-bar">
              <button class="iv-ghost" type="button" id="iv-redo">Start over</button>
              {" "}
              <span class="iv-muted iv-auto-hint">Your answer is sent automatically when you stop talking.</span>
            </div>
          </div>
          <div class="iv-card iv-feedback" id="iv-feedback" hidden aria-live="polite"></div>
          <p class="iv-error" id="iv-error" role="alert" hidden></p>
        </section>
        {/* 3. Report */}
        <section class="iv-report" id="iv-report" hidden aria-live="polite"></section>
      </div>
  </DashboardPage>
);
