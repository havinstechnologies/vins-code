// Student screens: dashboard, test runner, results, progress, leaderboard.
import { route, session, setLeaveGuard } from '../app.js';
import { get, post, put } from '../api.js';
import { esc, render, toast, confirmDialog, empty, fmtDate, fmtDuration, pct, scoreTone, cap, $, $$ } from '../ui.js';
import { hbars, line, ring } from '../charts.js';
import { printPaper } from '../paper.js';
import { syncResults } from '../fde-sync.js';

const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const firstName = (n) => String(n || '').split(' ')[0];

const STATE = {
  available: ['Available', 'blue'], in_progress: ['In progress', 'amber'], completed: ['Completed', 'green'],
  upcoming: ['Upcoming', 'grey'], missed: ['Closed', 'grey'], makeup: ['Missed - make up', 'red'], locked: ['Locked', 'grey'],
};
// Green = done on the test's day; red = done late, missed or still pending.
const badge = (s, t) => {
  if (s === 'completed' && t && t.onTime != null) return t.onTime ? '<span class="badge green">✓ Done on time</span>' : '<span class="badge red">Done late</span>';
  if (s === 'available') return '<span class="badge red">Pending</span>';
  if (s === 'in_progress') return '<span class="badge red">In progress</span>';
  if (s === 'locked') return '<span class="badge red">🔒 Pending</span>';
  return `<span class="badge ${STATE[s]?.[1] || 'grey'}">${esc(STATE[s]?.[0] || s)}</span>`;
};
const dayClass = (t) => (t.state === 'completed' ? (t.onTime === false ? 'day-late' : 'day-ok') : t.state === 'upcoming' ? '' : 'day-late');

function testAction(t) {
  if (t.state === 'available') return `<a class="btn primary" href="#/test/${esc(t.id)}">Start test</a>`;
  if (t.state === 'in_progress') return `<a class="btn primary" href="#/test/${esc(t.id)}">Resume</a>`;
  if (t.state === 'completed' && t.attemptId) return `<a class="btn ghost" href="#/results/${esc(t.attemptId)}">View result</a>`;
  if (t.state === 'upcoming') return `<span class="muted small">Opens ${esc(fmtDate(t.availableFrom))}</span>`;
  if (t.state === 'makeup') return `<a class="btn primary" href="#/test/${esc(t.id)}">Start make-up</a>`;
  if (t.state === 'locked') return `<span class="muted small">🔒 Finish "${esc(t.lockedBy?.title || 'the earlier test')}" first</span>`;
  return '';
}

// ---------------- Dashboard ----------------
route('/', 'student', async () => {
  const d = await get('/student/dashboard');
  const p = d.progress; const st = p.stats;
  const oldestFirst = [...d.tests].reverse();
  const today = oldestFirst.find((t) => t.state === 'in_progress') || oldestFirst.find((t) => t.state === 'makeup') || oldestFirst.find((t) => t.state === 'available');
  const pendingMakeups = d.tests.filter((t) => t.state === 'makeup').length;
  const others = d.tests.filter((t) => t !== today);
  render(`
  <section class="hero">
    <div><p class="eyebrow">${esc(session.user.student.batch.name)} · ${esc(cap(session.user.student.mode))}</p>
      <h1>${esc(greet())}, ${esc(firstName(session.user.name))} 👋</h1>${d.currentTopic ? `<p class="now-learning">📚 Now learning: <strong>${esc(d.currentTopic.name)}</strong>${d.currentTopic.subtopics.length ? ` <span class="muted">· ${esc(d.currentTopic.subtopics.join(', '))}</span>` : ''}</p>` : '<p class="muted">Learn. Practice. Assess. Improve.</p>'}</div>
    <div class="streak" title="Current streak"><span aria-hidden="true">🔥</span><strong>${st.currentStreak}</strong><small>day streak</small></div>
  </section>

  <section class="card today ${today ? '' : 'none'}">
    ${today ? `<div><p class="eyebrow">Today's assessment</p><h2>${esc(today.title)}</h2>
      <ul class="meta"><li>📝 ${today.questionCount} questions</li><li>⏱ ${today.durationMinutes} minutes</li><li>🎯 ${esc(cap(today.difficulty))}</li><li>${esc(today.topic)}</li></ul></div>
      <div class="today-cta">${badge(today.state, today)}<a class="btn primary lg" href="#/test/${esc(today.id)}">${today.state === 'in_progress' ? 'Resume test' : today.state === 'makeup' ? 'Start make-up' : 'Start test'}</a></div>${today.state === 'makeup' ? `<p class="makeup-note">You missed this test. Complete it to unlock your next tests${pendingMakeups > 1 ? ` (${pendingMakeups} make-ups pending)` : ''}.</p>` : ''}`
    : `<div><p class="eyebrow">Today's assessment</p><h2>You're all caught up ✨</h2><p class="muted">No assessment is open right now. New tests appear here as soon as your trainer publishes them.</p></div>`}
  </section>

  <section class="stats">
    <div class="stat"><span>Average score</span><strong>${pct(st.averageScore)}</strong></div>
    <div class="stat"><span>Tests completed</span><strong>${st.completedTests}<small> / ${st.totalTests}</small></strong></div>
    <div class="stat"><span>Best score</span><strong>${pct(st.highestScore)}</strong></div>
    <div class="stat"><span>Questions answered</span><strong>${st.questionsAnswered}</strong></div>
  </section>

  <div class="grid two">
    <section class="card"><h2 class="h3">Topic performance</h2>${hbars(p.topicPerformance.map((t) => ({ label: t.name, value: t.percentage, sub: `${t.tests} test${t.tests === 1 ? '' : 's'}` })))}</section>
    <section class="card"><h2 class="h3">Focus areas</h2>
      ${p.weakTopics.length ? `<p class="small muted">Concepts below 70% - worth revising</p>${hbars(p.weakTopics.map((t) => ({ label: t.name, value: t.percentage })))}` : '<p class="muted small">No weak areas detected yet. Keep going!</p>'}
      ${p.strongTopics.length ? `<h3 class="h4">Strong areas</h3><div class="chips">${p.strongTopics.map((t) => `<span class="chip good">${esc(t.name)} · ${pct(t.percentage)}</span>`).join('')}</div>` : ''}
    </section>
  </div>

  <section class="card"><div class="card-head"><h2 class="h3">All assessments</h2></div>
    ${others.length ? `<ul class="list">${others.map((t) => `<li class="${dayClass(t)}"><div><strong>${esc(t.title)}</strong><div class="small muted">${esc(t.topic)} · ${t.questionCount} Q · ${t.durationMinutes} min${t.testDay ? ` · ${esc(new Date(t.testDay + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))}` : ''}</div></div>
      <div class="list-right">${badge(t.state, t)}${t.result ? `<span class="score ${scoreTone(t.result.percentage)}">${pct(t.result.percentage)}</span>` : ''}${testAction(t)}</div></li>`).join('')}</ul>`
    : empty('📭', 'No other assessments yet')}
  </section>

  <section class="card"><h2 class="h3">Achievements</h2><div class="badges">${p.achievements.map((a) => `<div class="ach ${a.earned ? 'earned' : ''}" title="${esc(a.description)}">
    <span class="ach-icon" aria-hidden="true">${esc(a.icon)}</span><strong>${esc(a.title)}</strong><small>${esc(a.description)}</small>
    ${a.earned ? '' : `<div class="prog"><div style="width:${Math.round(a.progress * 100)}%"></div></div>`}</div>`).join('')}</div></section>`);
});

// ---------------- Test runner ----------------
route('/test/:id', 'student', async ({ id }) => {
  let attempt;
  try { attempt = await post(`/student/tests/${encodeURIComponent(id)}/start`); } catch (e) {
    if (e.code === 'already_submitted') {
      const t = await get(`/student/tests/${encodeURIComponent(id)}`);
      if (t.test.attempt?.id) { location.replace(`#/results/${t.test.attempt.id}`); return; }
    }
    render(`<div class="state error"><div class="state-icon">⚠️</div><h3>${esc(e.message)}</h3><a class="btn" href="#/">Back to dashboard</a></div>`);
    return;
  }
  runTest(id, attempt.attempt);
});

function runTest(testId, a) {
  const qs = a.questions;
  const answers = a.answers || {}; // qid -> {selected, marked}
  const feedback = a.feedback || {}; // qid -> {selected, correct, correctAnswer, explanation}
  const skew = Date.now() - new Date(a.serverNow).getTime();
  const deadline = new Date(a.expiresAt).getTime() + skew;
  let idx = Math.max(0, qs.findIndex((q) => !feedback[q.id]));
  if (idx === -1 || idx >= qs.length) idx = 0;
  let submitting = false; let finished = false; let timer = null;
  let answering = false; // true while an answer request is in flight - blocks double/rapid selection
  // One attempt per question: the first answer is final. Was it correct?
  const firstCorrect = (f) => {
    if (f.status) return f.status === 'correct';
    return f.correctAnswer ? f.selected === f.correctAnswer : f.correct === true;
  };

  const unload = (e) => { if (!finished) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', unload);
  setLeaveGuard(() => (finished ? null : 'Your test is still running (answers are saved). Leave this page?'));
  const cleanup = () => { finished = true; clearInterval(timer); window.removeEventListener('beforeunload', unload); document.removeEventListener('keydown', keys); setLeaveGuard(null); };

  render(`<section class="exam">
    <header class="exam-head">
      <div><p class="eyebrow">${esc(a.test.topic)} · ${esc(cap(a.test.difficulty))}</p><h1 class="h2">${esc(a.test.title)}</h1></div>
      <div class="timer" id="timer" role="timer" aria-live="off">--:--</div>
    </header>
    <div class="progress" aria-hidden="true"><div id="bar"></div></div>
    <div class="exam-body">
      <article class="card qcard" id="qcard" aria-live="polite"></article>
      <aside class="card palette-card"><h2 class="h4">Questions</h2><div class="palette" id="palette"></div>
        <ul class="legend small"><li><i class="legend-sw right"></i>Correct</li><li><i class="legend-sw bad"></i>Wrong</li><li><i class="legend-sw"></i>Not answered</li><li><i class="legend-sw mark"></i>Marked</li></ul>
        <button class="btn primary block" id="submit">Submit test</button></aside>
    </div></section>`);

  const answeredCount = () => qs.filter((q) => feedback[q.id]).length;

  function drawPalette() {
    $('#palette').innerHTML = qs.map((q, i) => {
      const f = feedback[q.id]; const m = answers[q.id]?.marked;
      const st = !f ? '' : firstCorrect(f) ? 'right' : 'bad';
      const cls = [st, m ? 'mark' : '', i === idx ? 'cur' : ''].join(' ');
      const label = !f ? 'not answered' : firstCorrect(f) ? 'correct' : 'wrong';
      return `<button class="pal ${cls}" data-i="${i}" aria-label="Question ${i + 1}, ${label}${m ? ', marked for review' : ''}">${i + 1}</button>`;
    }).join('');
    $$('#palette .pal').forEach((b) => b.addEventListener('click', () => { idx = Number(b.dataset.i); draw(); }));
    $('#bar').style.width = `${(answeredCount() / qs.length) * 100}%`;
  }

  function draw() {
    const q = qs[idx]; const f = feedback[q.id]; const marked = answers[q.id]?.marked;
    $('#qcard').innerHTML = `
      <div class="qtop"><span class="qnum">Question ${idx + 1} / ${qs.length}</span><span class="chip">${esc(q.concept)}</span></div>
      <h2 class="qtext">${esc(q.question)}</h2>
      <div class="options" role="radiogroup" aria-label="Answer options">${['A', 'B', 'C', 'D'].map((L) => {
        // Once answered, the question is locked: user's pick is red if wrong, the right answer is green.
        const ok = f ? firstCorrect(f) : false;
        const isRight = Boolean(f) && (f.correctAnswer ? L === f.correctAnswer : ok && L === f.selected);
        const isWrong = Boolean(f) && !ok && L === f.selected;
        const cls = isRight ? 'correct' : isWrong ? 'wrong' : f ? 'dim' : '';
        const disabled = Boolean(f);
        return `<button class="opt ${cls}" role="radio" aria-checked="${Boolean(f) && L === f.selected}" data-l="${L}" ${disabled ? 'disabled' : ''}>
          <span class="ol">${L}</span><span class="ot">${esc(q.options[L])}</span>${isRight ? '<span class="om" aria-label="correct answer">✓</span>' : isWrong ? '<span class="om" aria-label="wrong answer">✗</span>' : ''}</button>`;
      }).join('')}</div>
      ${!f ? '<p class="small muted">Pick one answer. You get only one chance - once you select an option it is locked and cannot be changed. Keys: A-D, ← →.</p>'
        : firstCorrect(f) ? `<div class="explain good"><strong>✅ Correct!</strong>${f.explanation ? `<p>${esc(f.explanation)}</p>` : ''}</div>`
          : `<div class="explain bad"><strong>❌ Wrong.</strong> <span class="small">Your answer: ${esc(f.selected)}${f.correctAnswer ? ` · Correct answer: ${esc(f.correctAnswer)}` : ''}</span>${f.explanation ? `<p>${esc(f.explanation)}</p>` : f.correctAnswer ? '' : '<p>The correct answer is shown in your results after you submit.</p>'}</div>`}
      <div class="qnav"><button class="btn ghost" id="prev" ${idx === 0 ? 'disabled' : ''}>← Previous</button>
        <button class="btn ghost" id="mark" aria-pressed="${Boolean(marked)}">${marked ? '⚑ Marked' : '⚐ Mark for review'}</button>
        ${idx < qs.length - 1 ? '<button class="btn primary" id="next">Next →</button>' : '<button class="btn primary" id="fin">Finish</button>'}</div>`;
    $$('#qcard .opt').forEach((b) => b.addEventListener('click', () => choose(b.dataset.l)));
    $('#prev').addEventListener('click', () => { idx--; draw(); });
    $('#next')?.addEventListener('click', () => { idx++; draw(); });
    $('#fin')?.addEventListener('click', () => submit(false));
    $('#mark').addEventListener('click', toggleMark);
    drawPalette();
  }

  async function choose(L) {
    const q = qs[idx];
    // Only one answer per question, and only one request at a time (stops double clicks / fast key presses).
    if (submitting || answering || feedback[q.id]) return;
    answering = true;
    $$('#qcard .opt').forEach((b) => { b.disabled = true; if (b.dataset.l === L) b.classList.add('picked'); });
    try {
      const r = await post(`/student/tests/${encodeURIComponent(testId)}/answer`, { questionId: q.id, selected: L });
      // Keep the first answer as final even if the server reports a different "selected".
      feedback[q.id] = { ...r, selected: r.selected ?? L }; answers[q.id] = { ...(answers[q.id] || {}), selected: feedback[q.id].selected };
      answering = false; draw();
    } catch (e) {
      answering = false;
      if (e.code === 'already_submitted') return timeUp();
      toast(e.message, 'error'); draw();
    }
  }

  async function toggleMark() {
    const q = qs[idx]; const marked = !answers[q.id]?.marked;
    answers[q.id] = { ...(answers[q.id] || {}), marked };
    draw();
    try { await put(`/student/tests/${encodeURIComponent(testId)}/answers`, { answers: [{ questionId: q.id, selected: feedback[q.id]?.selected ?? null, marked }] }); } catch (e) { toast(e.message, 'error'); }
  }

  function keys(e) {
    if (e.target?.closest?.('input,textarea,select')) return;
    if (document.querySelector('.modal') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toUpperCase();
    if (['A', 'B', 'C', 'D'].includes(k)) choose(k);
    else if (e.key === 'ArrowRight' && idx < qs.length - 1) { idx++; draw(); } else if (e.key === 'ArrowLeft' && idx > 0) { idx--; draw(); }
  }
  document.addEventListener('keydown', keys);

  async function submit(auto) {
    if (submitting) return;
    if (!auto) {
      const left = qs.length - answeredCount();
      const ok = await confirmDialog({
        title: 'Submit your test?', confirm: 'Submit',
        body: `<p>You answered <strong>${answeredCount()}</strong> of ${qs.length} questions.${left ? ` <strong>${left}</strong> will be counted as skipped.` : ''}</p><p class="small muted">You can't change answers after submitting.</p>`,
      });
      if (!ok) return;
    }
    submitting = true;
    try {
      const r = await post(`/student/tests/${encodeURIComponent(testId)}/submit`, { answers: [] });
      cleanup(); showCompleted(r.result);
      syncResults(session.user?.name);
    } catch (e) {
      if (e.code === 'already_submitted') { cleanup(); location.replace(`#/results/${a.attemptId}`); return; }
      submitting = false; toast(e.message, 'error');
    }
  }

  function timeUp() { toast('Time is up - submitting your test.', 'info'); submit(true); }

  function tick() {
    const left = Math.round((deadline - Date.now()) / 1000);
    const el = $('#timer'); if (!el) return clearInterval(timer);
    el.textContent = fmtDuration(Math.max(0, left));
    el.classList.toggle('warn', left <= 300); el.classList.toggle('danger', left <= 60);
    if (left <= 0 && !submitting) { clearInterval(timer); timeUp(); }
  }
  $('#submit').addEventListener('click', () => submit(false));
  timer = setInterval(tick, 1000); tick();
  draw();
}

function showCompleted(r) {
  const s = r.score;
  render(`<section class="done card">
    <div class="done-top"><h1>Assessment completed 🎉</h1><p class="muted">${esc(r.test.title)}</p></div>
    <div class="done-score">${ring(s.percentage, { size: 168 })}<div class="big">${s.correct} / ${s.total}</div></div>
    <div class="stats compact"><div class="stat good"><span>Correct</span><strong>${s.correct}</strong></div><div class="stat bad"><span>Wrong</span><strong>${s.wrong}</strong></div>
      <div class="stat"><span>Skipped</span><strong>${s.skipped}</strong></div><div class="stat"><span>Time taken</span><strong>${fmtDuration(s.timeTakenSeconds)}</strong></div></div>
    <div class="actions"><a class="btn primary" href="#/results/${esc(r.attemptId)}">View detailed analysis</a><a class="btn ghost" href="#/">Back to dashboard</a></div>
  </section>`);
}

// ---------------- Result detail ----------------
export function resultView(r, { back = '#/results', admin = false } = {}) {
  const s = r.score;
  return `<div class="page-head"><a class="back" href="${back}">← Back</a><div class="actions"><button class="btn" type="button" data-print>🖨 Print / Save as PDF</button></div></div>
  <section class="card result-head">
    <div>${ring(s.percentage)}</div>
    <div><p class="eyebrow">${esc(r.test.topic)} · ${esc(cap(r.test.difficulty))}${admin && r.student ? ` · ${esc(r.student)}` : ''}</p><h1 class="h2">${esc(r.test.title)}</h1>
      <p class="muted small">${r.status === 'auto_submitted' ? 'Auto-submitted when time ran out · ' : ''}${esc(fmtDate(r.submittedAt))}</p>
      <div class="stats compact"><div class="stat good"><span>Correct</span><strong>${s.correct}</strong></div><div class="stat bad"><span>Wrong</span><strong>${s.wrong}</strong></div>
      <div class="stat"><span>Skipped</span><strong>${s.skipped}</strong></div><div class="stat"><span>Time</span><strong>${fmtDuration(s.timeTakenSeconds)}</strong></div></div></div>
  </section>
  <div class="grid two"><section class="card"><h2 class="h3">Concept performance</h2>${hbars(r.conceptPerformance.map((c) => ({ label: c.name, value: c.percentage, sub: `${c.correct}/${c.total}` })))}</section>
  <section class="card"><h2 class="h3">Difficulty</h2>${hbars(r.difficultyPerformance.map((c) => ({ label: cap(c.name), value: c.percentage, sub: `${c.correct}/${c.total}` })))}</section></div>
  <section class="card"><h2 class="h3">Question review</h2><div class="filters" role="group" aria-label="Filter questions">
    <button class="chip-btn on" data-f="all">All (${r.questions.length})</button><button class="chip-btn" data-f="wrong">Wrong (${s.wrong})</button><button class="chip-btn" data-f="skipped">Skipped (${s.skipped})</button></div>
  <ol class="review">${r.questions.map((q) => `<li class="rq ${q.isCorrect ? 'ok' : q.selected ? 'bad' : 'skipped'}" data-k="${q.isCorrect ? 'right' : q.selected ? 'wrong' : 'skipped'}">
    <div class="rq-head"><strong>Question ${q.number}</strong><span class="chip">${esc(q.concept)}</span><span class="chip">${esc(cap(q.difficulty))}</span></div>
    <p class="qtext sm">${esc(q.question)}</p>
    <ul class="ropts">${['A', 'B', 'C', 'D'].map((L) => `<li class="${L === q.correctAnswer ? 'correct' : L === q.selected ? 'wrong' : ''}"><b>${L}.</b> ${esc(q.options[L])}${L === q.correctAnswer ? ' <span>✓ Correct answer</span>' : L === q.selected ? ' <span>✗ Your answer</span>' : ''}</li>`).join('')}</ul>
    ${q.selected ? '' : '<p class="small muted">Not answered</p>'}
    <div class="explain"><strong>Explanation</strong><p>${esc(q.explanation)}</p></div></li>`).join('')}</ol></section>`;
}
export function bindReview(result) {
  $('[data-print]')?.addEventListener('click', () => printPaper(result));
  $$('.filters .chip-btn').forEach((b) => b.addEventListener('click', () => {
    $$('.filters .chip-btn').forEach((x) => x.classList.toggle('on', x === b));
    $$('.review .rq').forEach((li) => { li.hidden = b.dataset.f !== 'all' && li.dataset.k !== b.dataset.f; });
  }));
}

route('/results/:attemptId', 'student', async ({ attemptId }) => {
  const { result } = await get(`/student/results/${encodeURIComponent(attemptId)}`);
  render(resultView(result)); bindReview(result);
});

route('/results', 'student', async () => {
  const { results } = await get('/student/results');
  if (!results.length) { render(`<h1>My tests</h1>${empty('📊', 'No tests taken this month yet', 'Every test you take this month is saved here with its date, score and paper. Everything resets on the 1st of each month.')}`); return; }
  const byBatch = {};
  for (const r of results) { const k = `${r.batch} · ${cap(r.mode)}`; byBatch[k] = (byBatch[k] || 0) + 1; }
  const correct = results.reduce((n, r) => n + r.correct, 0);
  const byDate = new Map();
  for (const r of results) { const d = r.completedDate || r.completedAt.slice(0, 10); if (!byDate.has(d)) byDate.set(d, []); byDate.get(d).push(r); }
  render(`<h1>My tests</h1>
  <p class="small muted">This month's tests. Tests, points and the leaderboard start fresh on the 1st of every month.</p>
  <section class="stats"><div class="stat"><span>Tests taken</span><strong>${results.length}</strong></div>
    <div class="stat"><span>Total points</span><strong>${correct}</strong></div>
    <div class="stat"><span>Days with a test</span><strong>${byDate.size}</strong></div>
    ${Object.entries(byBatch).map(([k, n]) => `<div class="stat"><span>${esc(k)}</span><strong>${n} test${n === 1 ? '' : 's'}</strong></div>`).join('')}</section>
  ${[...byDate.entries()].map(([d, list]) => `<section class="card"><div class="card-head"><h2 class="h3">${esc(new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</h2><span class="chip">${list.length} test${list.length === 1 ? '' : 's'}</span></div>
    <ul class="list">${list.map((r) => `<li><div><strong>${esc(r.title)}</strong>
      <div class="small muted">${esc(r.topic)} · ${esc(r.batch)} ${esc(cap(r.mode))} · ${r.correct}/${r.total} correct (${r.correct} pts) · ${fmtDuration(r.timeTakenSeconds)}</div></div>
      <div class="list-right"><span class="score ${scoreTone(r.percentage)}">${pct(r.percentage)}</span><a class="btn ghost sm" href="#/results/${esc(r.attemptId)}">Review</a><button class="btn ghost sm" type="button" data-pdf="${esc(r.attemptId)}">🖨 PDF</button></div></li>`).join('')}</ul></section>`).join('')}`);
  $$('[data-pdf]').forEach((b) => b.addEventListener('click', async () => {
    const w = window.open('', '_blank'); // open now (inside the click) so popup blockers allow it
    try { printPaper((await get(`/student/results/${encodeURIComponent(b.dataset.pdf)}`)).result, w); } catch (err) { w?.close(); toast(err.message, 'error'); }
  }));
});

// ---------------- Progress ----------------
route('/progress', 'student', async () => {
  const [p, monthData] = await Promise.all([get('/student/progress'), get('/student/tests')]); const s = p.stats;
  // Day colours: green = every test of that day was done that day; red = missed / pending / done late.
  const dayState = {};
  for (const t of monthData.tests) {
    if (t.state === 'upcoming' || !t.testDay) continue;
    const ok = t.state === 'completed' && t.onTime !== false;
    dayState[t.testDay] = dayState[t.testDay] === 'red' || !ok ? 'red' : 'green';
  }
  const days = []; const d0 = new Date(`${p.today}T00:00:00`);
  for (let i = 13; i >= 0; i--) { const d = new Date(d0); d.setDate(d.getDate() - i); const k = d.toLocaleDateString('en-CA'); days.push({ k, st: dayState[k] || '', l: d.toLocaleDateString(undefined, { weekday: 'narrow' }) }); }
  render(`<h1>My progress</h1>
  <section class="stats">
    <div class="stat"><span>Average</span><strong>${pct(s.averageScore)}</strong></div><div class="stat"><span>Highest</span><strong>${pct(s.highestScore)}</strong></div>
    <div class="stat"><span>Lowest</span><strong>${pct(s.lowestScore)}</strong></div><div class="stat"><span>Completion</span><strong>${pct(s.completionRate)}</strong></div>
    <div class="stat"><span>Current streak</span><strong>🔥 ${s.currentStreak}</strong></div><div class="stat"><span>Best streak</span><strong>${s.bestStreak}</strong></div>
    <div class="stat"><span>Correct / Wrong / Skipped</span><strong>${s.correctAnswers} / ${s.incorrectAnswers} / ${s.skippedAnswers}</strong></div><div class="stat"><span>Avg. time</span><strong>${fmtDuration(s.averageTimeSeconds)}</strong></div>
  </section>
  <section class="card"><h2 class="h3">Last 14 days</h2><p class="small muted"><span class="dot green"></span> test done that day · <span class="dot red"></span> missed, pending or done late</p><div class="days">${days.map((d) => `<span class="day ${d.st}" title="${esc(d.k)}${d.st === 'green' ? ' - done that day' : d.st === 'red' ? ' - not done that day' : ''}">${esc(d.l)}</span>`).join('')}</div></section>
  <section class="card"><h2 class="h3">Score history</h2>${line(p.scoreHistory.map((h) => ({ label: new Date(h.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), value: h.percentage })))}</section>
  <div class="grid two"><section class="card"><h2 class="h3">Topics</h2>${hbars(p.topicPerformance.map((t) => ({ label: t.name, value: t.percentage })))}</section>
  <section class="card"><h2 class="h3">Difficulty</h2>${hbars(p.difficultyPerformance.map((t) => ({ label: cap(t.name), value: t.percentage })))}</section></div>
  <section class="card"><h2 class="h3">Concepts</h2>${hbars(p.conceptPerformance.map((t) => ({ label: t.name, value: t.percentage, sub: `${t.correct}/${t.total} correct` })))}</section>`);
});

// ---------------- Leaderboard (students table, same batch + mode) ----------------
/** Profile photo (from the batch photo folder) or initials. */
const initials = (n) => (String(n || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?');
export const avatar = (e, size = '') => (e.photo
  ? `<img class="av ${size}" src="${esc(e.photo)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
  : `<span class="av ${size}" aria-hidden="true">${esc(initials(e.name))}</span>`);

/** "Where are you" summary for the signed-in student. */
function whereAreYou(b, ranked) {
  const me = b.entries.find((x) => x.isMe);
  if (!me) return '';
  if (!me.rank) {
    const pos = b.entries.indexOf(me) + 1;
    return `<section class="card where"><div class="where-me">${avatar(me, 'lg')}<div><h2 class="h3">📍 Where are you?</h2>
      <p class="where-big">#${pos} <small>of ${b.entries.length} in batch</small></p>
      <p class="muted">${ranked.length ? `Not ranked yet - ${ranked.length} student${ranked.length === 1 ? '' : 's'} ${ranked.length === 1 ? 'has' : 'have'} a score. Take a test to move up.` : 'Nobody has a score yet - take a test to be #1!'}</p></div></div>
      <div class="actions"><a class="btn primary" href="#/">Take a test</a><button class="btn" type="button" data-jump>Show me in the list ↓</button></div></section>`;
  }
  const idx = ranked.indexOf(me);
  const ahead = idx > 0 ? ranked[idx - 1] : null;
  const top = Math.max(1, Math.round((me.rank / ranked.length) * 100));
  const gap = ahead ? ahead.points - me.points : 0;
  return `<section class="card where"><div class="where-me">${avatar(me, 'lg')}<div><h2 class="h3">📍 Where are you?</h2>
    <p class="where-big">#${me.rank} <small>of ${ranked.length} ranked · ${b.batchSize} in batch</small></p>
    <p class="muted">${me.rank === 1 ? 'You are at the top of your batch! 🏆' : `Top ${top}% · ${ahead ? (gap > 0 ? `${gap} point${gap === 1 ? '' : 's'} (correct answer${gap === 1 ? '' : 's'}) behind ${esc(ahead.name)} (#${ahead.rank})` : `level on points with ${esc(ahead.name)} - higher accuracy or a faster time moves you up`) : ''}`}</p>
    <div class="chips"><span class="chip"><b>${me.points}</b> points</span><span class="chip">${pct(me.percentage)} accuracy</span><span class="chip">${me.correct}/${me.total} correct</span><span class="chip">${me.tests} test${me.tests === 1 ? '' : 's'}</span>${me.streak ? `<span class="chip">🔥 ${me.streak} day streak</span>` : ''}</div></div></div>
    <button class="btn" type="button" data-jump>Show me in the list ↓</button></section>`;
}

export function boardView(b, { title, period }) {
  const ranked = b.entries.filter((e) => e.rank);
  const waiting = b.entries.filter((e) => !e.rank);
  const medal = (r) => (r <= 3 ? ['🥇', '🥈', '🥉'][r - 1] : r);
  const podium = ranked.slice(0, 3);
  const podiumHtml = podium.length ? `<section class="podium" aria-label="Top 3">${[podium[1], podium[0], podium[2]].filter(Boolean).map((e) => `
    <div class="pod p${e.rank}${e.isMe ? ' is-me' : ''}">${avatar(e, 'lg')}<div class="pod-medal">${medal(e.rank)}</div>
      <strong class="pod-name">${esc(e.name)}${e.isMe ? ' (you)' : ''}</strong>
      <div class="pod-pts">${e.points}<small> pts</small></div>
      <div class="small muted">${e.tests} test${e.tests === 1 ? '' : 's'} · ${pct(e.percentage)}</div></div>`).join('')}</section>` : '';
  const row = (e) => `<tr class="${e.isMe ? 'is-me' : ''} ${e.rank ? '' : 'waiting'}" ${e.isMe ? 'id="lb-me"' : ''}>
    <td class="rank r${e.rank || 0}">${e.rank ? medal(e.rank) : '-'}</td>
    <td><div class="who">${avatar(e)}<span>${esc(e.name)}${e.isMe ? ' <b class="you">you</b>' : ''}${e.streak ? ` <small>🔥${e.streak}</small>` : ''}</span></div></td>
    <td class="num pts">${e.rank ? e.points : '-'}</td>
    <td class="num">${e.tests}</td>
    <td class="num">${e.rank ? `${e.correct}/${e.total}` : '-'}</td>
    <td class="num">${e.rank ? `<span class="score ${scoreTone(e.percentage)}">${pct(e.percentage)}</span>` : '<span class="small muted">not attempted</span>'}</td></tr>`;
  return `<h1>${esc(title)}</h1>
  <div class="toolbar"><div class="filters" role="group" aria-label="Period">${[['day', 'Today'], ['week', 'This week'], ['all', 'This month']].map(([k, l]) => `<button class="chip-btn ${k === period ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div></div>
  ${whereAreYou(b, ranked)}
  ${podiumHtml}
  <section class="card">
    <p class="small muted">${b.participants} of ${b.batchSize} students in ${esc(b.batch.name)} have taken a test in this period. <strong>1 point for every correct answer</strong> (30 questions, 20 correct = 20 points). Ties: higher accuracy, then less time.</p>
    ${b.entries.length ? `<div class="table-wrap"><table class="lbtable"><thead><tr><th>#</th><th>Student</th><th class="num">Points</th><th class="num">Tests</th><th class="num">Correct</th><th class="num">Accuracy</th></tr></thead>
      <tbody>${ranked.map(row).join('')}${waiting.map(row).join('')}</tbody></table></div>` : empty('👥', 'No students in this batch yet')}
  </section>`;
}

route('/leaderboard', 'student', async () => {
  let period = 'all'; let scope = 'mode';
  async function load() {
    const b = await get(`/student/leaderboard?period=${period}&scope=${scope}`);
    render(boardView(b, { title: `${b.batch.name} leaderboard`, period, scope, scopeToggle: true }));
    $$('[data-p]').forEach((x) => x.addEventListener('click', () => { period = x.dataset.p; load(); }));
    $('[data-jump]')?.addEventListener('click', () => { const el = document.getElementById('lb-me'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.classList.add('flash'); setTimeout(() => el?.classList.remove('flash'), 1600); });
  }
  await load();
});
