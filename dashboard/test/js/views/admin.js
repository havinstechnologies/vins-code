// Admin screens.
import { route } from '../app.js';
import { PORTAL } from '../portal-config.js';
import { get, post, put, del, qs } from '../api.js';
import { esc, render, toast, confirmDialog, empty, fmtDate, fmtDateTime, fmtDuration, pct, scoreTone, cap, formData, withBusy, $, $$ } from '../ui.js';
import { hbars, line, vbars } from '../charts.js';
import { resultView, bindReview, boardView } from './student.js';

let metaCache = null;
// Code Init uses a single batch (FDE): every batch list in the admin panel shows only that batch.
const ONLY_BATCH = PORTAL.batchId;
const onlyBatch = (list, id = (b) => b.id) => (list || []).filter((b) => id(b) === ONLY_BATCH);
const meta = async (fresh = false) => {
  if (metaCache && !fresh) return metaCache;
  const m = await get('/admin/meta');
  return (metaCache = { ...m, batches: onlyBatch(m.batches) });
};
const STATUS_TONE = { draft: 'grey', generated: 'amber', reviewed: 'blue', published: 'green', closed: 'grey' };
const sbadge = (s) => `<span class="badge ${STATUS_TONE[s] || 'grey'}">${esc(cap(s))}</span>`;
// With a single batch, new tests start with it ticked (pass `selected` to show a test's own batches).
const batchChecks = (batches, selected = batches.length === 1 ? [batches[0].id] : []) => `<div class="checks">${batches.map((b) => `<label class="check"><input type="checkbox" name="batchIds" value="${esc(b.id)}" ${selected.includes(b.id) ? 'checked' : ''}> ${esc(b.name)}${b.currentTopic ? ` <small class="muted">(${esc(b.currentTopic)})</small>` : ''}</label>`).join('')}</div>`;
const shortDay = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

// ---------------- Dashboard ----------------
route('/admin', 'admin', async () => {
  const d = await get('/admin/dashboard'); const o = d.overview;
  render(`<div class="page-head"><h1>Admin dashboard</h1><div class="actions"><a class="btn" href="#/admin/tests">📋 Manage tests</a><a class="btn" href="#/admin/batches">📚 Batch topics</a><a class="btn primary" href="#/admin/generate">✨ Generate test</a></div></div>
  <section class="stats">
    <div class="stat"><span>Total students</span><strong>${o.totalStudents}</strong></div><div class="stat"><span>Active students</span><strong>${o.activeStudents}</strong></div>
    <div class="stat"><span>Tests created</span><strong>${o.testsCreated}</strong></div><div class="stat"><span>Tests completed</span><strong>${o.testsCompleted}</strong></div>
    <div class="stat"><span>Average score</span><strong>${pct(o.averageScore)}</strong></div><div class="stat"><span>Completion rate</span><strong>${pct(o.completionRate)}</strong></div>
  </section>
  <section class="batch-grid">${onlyBatch(d.batches).map((b) => `<a class="card batch" href="#/admin/students?batch=${esc(b.id)}"><h2 class="h3">${esc(b.name)}</h2>
    <p><strong>${b.studentCount}</strong> students · <strong>${pct(b.averageScore)}</strong> avg</p>
    <p class="small muted">${b.todaysTest ? `Today: ${esc(b.todaysTest.title)} · ${pct(b.todaysTest.completion)} done` : 'No test open today'}</p></a>`).join('')}</section>
  <div class="grid two"><section class="card"><h2 class="h3">Completions (14 days)</h2>${vbars(d.daily.map((x) => ({ label: shortDay(x.date), value: x.completions })))}</section>
  <section class="card"><h2 class="h3">Weak topics</h2>${hbars(d.weakTopics.map((t) => ({ label: t.name, value: t.percentage })))}</section></div>
  <section class="card"><h2 class="h3">Recent results</h2>${d.recentResults.length ? `<ul class="list">${d.recentResults.map((r) => `<li><div><strong>${esc(r.name)}</strong><div class="small muted">${esc(r.batch)} · ${esc(r.title)} · ${esc(fmtDateTime(r.created_at))}</div></div>
    <div class="list-right"><span class="score ${scoreTone(r.percentage)}">${pct(r.percentage)}</span><a class="btn ghost sm" href="#/admin/results/${esc(r.attempt_id)}">View</a></div></li>`).join('')}</ul>` : empty('📭', 'No results yet')}</section>`);
});

// ---------------- AI generator ----------------
route('/admin/generate', 'admin', async () => {
  const m = await meta(true);
  const providers = m.providers.filter((p) => p.enabled && p.configured && !p.demo);
  render(`<h1>✨ AI test generator</h1>
  ${m.generationEnabled ? '' : '<div class="alert error">AI generation is turned off in Settings.</div>'}
  <form class="card form" id="gen">
    <div class="grid two">
      <label>Topic<input name="topic" list="topics" required maxlength="80" placeholder="Kubernetes"><datalist id="topics">${m.topics.map((t) => `<option value="${esc(t)}">`).join('')}</datalist></label>
      <label>Title (optional)<input name="title" maxlength="160" placeholder="Kubernetes Deployments - Day 12"></label>
    </div>
    <label>Subtopics <small class="muted">(comma separated)</small><input name="subtopics" maxlength="600" placeholder="Deployments, ReplicaSets, Rolling Updates"></label>
    <div class="grid three">
      <label>Difficulty<select name="difficulty">${['easy', 'medium', 'hard', 'mixed'].map((d) => `<option value="${d}" ${d === 'medium' ? 'selected' : ''}>${cap(d)}</option>`).join('')}</select></label>
      <label>Questions<input name="count" type="number" min="1" max="50" value="25" required></label>
      <label>Duration (minutes)<input name="durationMinutes" type="number" min="1" max="300" value="30" required></label>
    </div>
    <fieldset><legend>Assign batches</legend>${batchChecks(m.batches)}</fieldset>
    <label>Additional instructions<textarea name="instructions" maxlength="1000" rows="3" placeholder="Create practical scenario-based questions suitable for DevOps students."></textarea></label>
    <label>AI provider<select name="provider"><option value="auto">Auto - best available model (recommended)</option>${providers.map((p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('')}</select></label>
    ${providers.length ? '' : '<p class="alert error">No AI provider has an API key yet. Add one in Settings or as a Cloudflare secret.</p>'}
    <label class="check publish-now"><input type="checkbox" name="publishNow" checked> <span><strong>Publish immediately</strong> so students in the selected batches see it right away <small class="muted">(only if every question passes validation; otherwise it waits for your review)</small></span></label>
    <button class="btn primary lg" id="go">✨ Generate test</button>
  </form><div id="genstate"></div>`);
  const genForm = $('#gen');
  const fillFromBatch = (id, force) => {
    const b = m.batches.find((x) => x.id === id);
    if (!b?.currentTopic) return;
    if (force || !genForm.topic.value.trim()) {
      genForm.topic.value = b.currentTopic;
      genForm.subtopics.value = (b.currentSubtopics || []).join(', ');
    }
  };
  const want = new URLSearchParams(location.hash.split('?')[1] || '').get('batch');
  if (want) {
    const cb = genForm.querySelector(`[name="batchIds"][value="${CSS.escape(want)}"]`);
    if (cb) cb.checked = true;
    fillFromBatch(want, true);
  }
  genForm.querySelectorAll('[name="batchIds"]').forEach((cb) => cb.addEventListener('change', () => { if (cb.checked) fillFromBatch(cb.value, false); }));
  $('#gen').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = formData(e.target);
    const body = {
      topic: f.topic.trim(), subtopics: f.subtopics.split(',').map((s) => s.trim()).filter(Boolean), difficulty: f.difficulty,
      count: Number(f.count), durationMinutes: Number(f.durationMinutes), batchIds: f.batchIds || [], instructions: f.instructions.trim(), provider: f.provider,
    };
    if (f.title.trim()) body.title = f.title.trim();
    const steps = ['Analyzing topic', 'Creating questions', 'Validating answers', 'Checking duplicates', 'Preparing assessment'];
    let s = 0;
    const draw = () => { $('#genstate').innerHTML = `<section class="card gen-progress" aria-live="polite"><h2 class="h3">✨ AI is creating your assessment…</h2><ol>${steps.map((x, i) => `<li class="${i < s ? 'done' : i === s ? 'cur' : ''}">${i < s ? '✓' : i === s ? '<span class="spinner sm"></span>' : '·'} ${x}</li>`).join('')}</ol><p class="small muted">Large tests can take a minute or two.</p></section>`; };
    draw();
    const iv = setInterval(() => { if (s < steps.length - 1) { s++; draw(); } }, 6000);
    const btn = $('#go');
    try {
      const r = await withBusy(btn, () => post('/admin/tests/generate', body));
      clearInterval(iv);
      if (f.publishNow && body.batchIds.length && r.test.validation?.valid) {
        try {
          await post(`/admin/tests/${r.test.id}/publish`, { confirmReviewed: true });
          toast(`Generated ${r.report.produced} questions and published - students in the selected batches can see it now.`, 'success');
        } catch (pe) { toast(`Generated, but not published: ${pe.message}`, 'error'); }
      } else {
        toast(`Generated ${r.report.produced} of ${r.report.requested} questions. ${body.batchIds.length ? 'Review it, then click Publish.' : 'Assign a batch and click Publish.'}`, 'success');
      }
      location.hash = `#/admin/tests/${r.test.id}`;
    } catch (err) {
      clearInterval(iv);
      $('#genstate').innerHTML = `<div class="alert error" role="alert"><strong>Generation failed.</strong> ${esc(err.message)}</div>`;
    }
  });
});

// ---------------- Tests ----------------
route('/admin/tests', 'admin', async () => {
  const [{ tests }, m] = await Promise.all([get('/admin/tests'), meta()]);
  const draw = (status = '', search = '') => {
    const list = tests.filter((t) => (!status || t.status === status) && (!search || `${t.title} ${t.topic}`.toLowerCase().includes(search.toLowerCase())));
    $('#tlist').innerHTML = list.length ? `<div class="table-wrap"><table><thead><tr><th>Test</th><th>Batches</th><th>Qs</th><th>Min</th><th>Status</th><th>Created</th><th>Results</th><th></th></tr></thead><tbody>
      ${list.map((t) => `<tr><td><strong>${esc(t.title)}</strong><div class="small muted">${esc(t.topic)} · ${esc(cap(t.difficulty))}</div></td>
      <td>${t.batches.map((b) => `<span class="chip">${esc(b.name)}</span>`).join(' ') || '<span class="muted small">none</span>'}</td>
      <td>${t.questionCount}</td><td>${t.durationMinutes}</td><td>${sbadge(t.status)}${t.status === 'published' ? '<div class="small ok-text">visible to students</div>' : `<div class="small warn-text">not visible yet</div>${['generated', 'reviewed', 'draft'].includes(t.status) && t.questionCount && t.batches.length ? `<button class="btn primary sm" data-pub="${esc(t.id)}" data-batches="${esc(t.batches.map((b) => b.name).join(', '))}">🚀 Publish</button>` : ''}`}</td><td class="small">${esc(fmtDate(t.createdAt))}</td>
      <td class="small">${t.completions ? `${t.completions} · ${pct(t.avgScore)}` : '-'}</td><td><a class="btn ghost sm" href="#/admin/tests/${esc(t.id)}">Open</a></td></tr>`).join('')}</tbody></table></div>`
      : empty('🗂', 'No tests match', 'Generate one with the AI test generator.');
  };
  render(`<div class="page-head"><h1>Tests</h1><div class="actions"><button class="btn" id="newtest">+ Create test manually</button><a class="btn primary" href="#/admin/generate">✨ Generate with AI</a></div></div>
  <div class="toolbar"><input type="search" id="ts" placeholder="Search title or topic" aria-label="Search tests">
  <select id="tf" aria-label="Status"><option value="">All statuses</option>${['draft', 'generated', 'reviewed', 'published', 'closed'].map((s) => `<option value="${s}">${cap(s)}</option>`).join('')}</select></div>
  <section class="card" id="tlist"></section>`);
  void m;
  $('#newtest').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Create test manually', confirm: 'Create',
      body: `<form id="nt" class="form"><label>Title<input name="title" required minlength="3" maxlength="160" placeholder="Docker basics - Day 3"></label>
        <label>Topic<input name="topic" required maxlength="80" list="nt-topics"></label><datalist id="nt-topics">${m.topics.map((t) => `<option value="${esc(t)}">`).join('')}</datalist>
        <div class="grid two"><label>Difficulty<select name="difficulty">${['easy', 'medium', 'hard', 'mixed'].map((d) => `<option ${d === 'medium' ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
        <label>Duration (minutes)<input name="durationMinutes" type="number" min="1" max="300" value="30"></label></div>
        <fieldset><legend>Batches</legend>${batchChecks(m.batches)}</fieldset>
        <p class="small muted">You will add the questions on the next screen.</p></form>`,
    });
    if (!ok) return;
    const v = window.__lastNt; delete window.__lastNt;
    try {
      const r = await post('/admin/tests', { title: v.title.trim(), topic: v.topic.trim(), difficulty: v.difficulty, durationMinutes: Number(v.durationMinutes), batchIds: v.batchIds || [], questions: [] });
      toast('Test created. Add questions below.', 'success');
      location.hash = `#/admin/tests/${r.test.id}`;
    } catch (err) { toast(err.message, 'error'); }
  });
  // fill topic from the first ticked batch
  document.addEventListener('change', (e) => {
    const nt = document.getElementById('nt');
    if (!nt || e.target.name !== 'batchIds' || !e.target.checked || nt.topic.value.trim()) return;
    const b = m.batches.find((x) => x.id === e.target.value);
    if (b?.currentTopic) nt.topic.value = b.currentTopic;
  });
  $('#tlist').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-pub]');
    if (!b) return;
    const ok = await confirmDialog({ title: 'Publish this test?', confirm: 'Publish', body: `<p>Students in <strong>${esc(b.dataset.batches)}</strong> will see it on their dashboard right away.</p><p class="small muted">Make sure you have reviewed the questions.</p>` });
    if (!ok) return;
    try { await withBusy(b, () => post(`/admin/tests/${encodeURIComponent(b.dataset.pub)}/publish`, { confirmReviewed: true })); toast('Published - students can see it now.', 'success'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'error'); }
  });
  const f = () => draw($('#tf').value, $('#ts').value.trim());
  $('#tf').addEventListener('change', f); $('#ts').addEventListener('input', f);
  draw();
});

route('/admin/tests/:id', 'admin', async ({ id }) => {
  const [{ test: t }, m] = await Promise.all([get(`/admin/tests/${encodeURIComponent(id)}`), meta()]);
  const editable = !t.attempts;
  const v = t.validation || { valid: false, issues: [] };
  const issueFor = Object.fromEntries((v.issues || []).map((i) => [i.id, i.errors]));
  render(`<a class="back" href="#/admin/tests">← Tests</a>
  <div class="page-head"><div><h1 class="h2">${esc(t.title)}</h1><p class="muted small">${esc(t.topic)}${t.subtopics.length ? ` · ${esc(t.subtopics.join(', '))}` : ''} · ${esc(cap(t.difficulty))} · ${t.questionCount} questions · ${t.durationMinutes} min</p></div>${sbadge(t.status)}</div>
  ${t.status === 'published'
    ? `<div class="alert ok-banner">✅ <strong>Visible to students</strong> in ${t.batches.map((b) => esc(b.name)).join(', ') || 'no batch'}.</div>`
    : `<div class="alert warn-banner">👁 <strong>Students cannot see this test yet.</strong> ${t.batches.length ? `It is assigned to ${t.batches.map((b) => esc(b.name)).join(', ')}` : 'Assign at least one batch below'}, but it only appears for students after you click <strong>🚀 Publish</strong>.${t.questionCount ? '' : ' Add questions first.'}</div>`}
  <section class="card"><div class="actions wrap">
    ${['generated', 'draft'].includes(t.status) ? '<button class="btn" data-a="review">✓ Mark reviewed</button>' : ''}
    ${['generated', 'reviewed', 'draft'].includes(t.status) ? '<button class="btn primary" data-a="publish">🚀 Publish</button>' : ''}
    ${t.status === 'published' ? '<button class="btn" data-a="unpublish">Unpublish</button><button class="btn" data-a="close">Close</button>' : ''}
    ${editable ? '<button class="btn" id="addq">+ Add question</button><button class="btn" data-a="more">✨ Generate more</button>' : ''}
    <button class="btn" data-a="duplicate">⧉ Duplicate</button>
    <a class="btn ghost" href="#/admin/results?test=${esc(t.id)}">Results (${t.attempts})</a>
    <button class="btn danger" data-a="delete">Delete</button></div>
    <form id="settings" class="form inline-form">
      <div class="grid three"><label>Title<input name="title" value="${esc(t.title)}" maxlength="160"></label>
      <label>Duration (min)<input name="durationMinutes" type="number" min="1" max="300" value="${t.durationMinutes}"></label>
      <label>Available until <small class="muted">(optional)</small><input name="availableUntil" type="datetime-local" value="${t.availableUntil ? new Date(new Date(t.availableUntil).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}"></label></div>
      <fieldset><legend>Assigned batches</legend>${batchChecks(m.batches, t.batches.map((b) => b.id))}</fieldset>
      <button class="btn">Save settings</button></form></section>
  <section class="card"><div class="card-head"><h2 class="h3">Validation</h2>${v.valid ? '<span class="badge green">All questions valid</span>' : `<span class="badge amber">${(v.issues || []).length} issue(s)</span>`}</div>
    ${v.distribution ? `<p class="small muted">Answer positions: ${Object.entries(v.distribution).map(([k, n]) => `${esc(k)}=${esc(n)}`).join(' · ')}</p>` : ''}
    ${t.generation ? `<p class="small muted">Generated by ${esc(t.generation.providerUsed || '-')} (${esc(t.generation.model || '-')}) on ${esc(fmtDateTime(t.generation.createdAt))}</p>` : ''}
    ${editable ? '' : '<p class="small muted">Students have attempted this test, so questions are locked. Duplicate it to make changes.</p>'}</section>
  <section class="card"><h2 class="h3">Questions</h2><ol class="review admin">${t.questions.map((q, i) => `<li class="rq">
    <div class="rq-head"><strong>Q${i + 1}</strong><span class="chip">${esc(q.concept)}</span><span class="chip">${esc(cap(q.difficulty))}</span>${editable ? `<button class="btn ghost sm" data-edit="${i}">Edit</button><button class="btn ghost sm" data-rm="${i}">Remove</button>` : ''}</div>
    ${issueFor[q.id] ? `<div class="alert error small">${issueFor[q.id].map(esc).join('<br>')}</div>` : ''}
    <p class="qtext sm">${esc(q.question)}</p>
    <ul class="ropts">${['A', 'B', 'C', 'D'].map((L) => `<li class="${L === q.correct_answer ? 'correct' : ''}"><b>${L}.</b> ${esc(q.options[L])}${L === q.correct_answer ? ' <span>✓</span>' : ''}</li>`).join('')}</ul>
    <div class="explain"><strong>Explanation</strong><p>${esc(q.explanation)}</p></div></li>`).join('')}</ol></section>`);

  const reload = () => { window.dispatchEvent(new HashChangeEvent('hashchange')); };
  const tid = encodeURIComponent(t.id);
  const act = {
    review: () => post(`/admin/tests/${tid}/review`),
    publish: async () => {
      if (!t.batches.length) throw new Error('Assign at least one batch (Save settings) before publishing.');
      const ok = await confirmDialog({ title: 'Publish this test?', confirm: 'Publish', body: `<p>It will be visible to: <strong>${t.batches.map((b) => esc(b.name)).join(', ')}</strong>.</p><p class="small muted">Confirm you have reviewed all ${t.questionCount} questions.</p>` });
      if (ok) return post(`/admin/tests/${tid}/publish`, { confirmReviewed: true });
      return null;
    },
    unpublish: () => post(`/admin/tests/${tid}/unpublish`),
    close: () => post(`/admin/tests/${tid}/close`),
    duplicate: async () => { const r = await post(`/admin/tests/${tid}/duplicate`); location.hash = `#/admin/tests/${r.test.id}`; return null; },
    more: async () => {
      const ok = await confirmDialog({ title: 'Generate more questions', confirm: 'Generate', body: '<label>How many?<input id="morecount" type="number" min="1" max="25" value="5"></label>' });
      if (!ok) return null;
      const n = Number(document.getElementById('morecount')?.value || 5);
      toast('Generating more questions…');
      return post(`/admin/tests/${tid}/generate-more`, { count: n, provider: 'auto' });
    },
    delete: async () => {
      const n = t.attempts;
      const body = n ? `<p><strong>${n} student${n === 1 ? ' has' : 's have'} taken this test.</strong> Deleting it also deletes ${n === 1 ? 'that result' : 'those results'} and removes the test from their history and the leaderboard.</p><p>This cannot be undone. To keep the results, use <strong>Close</strong> instead.</p>` : '<p>This cannot be undone.</p>';
      if (!(await confirmDialog({ title: n ? 'Delete test and its results?' : 'Delete test?', body, confirm: n ? 'Delete test and results' : 'Delete', tone: 'danger' }))) return null;
      await del(`/admin/tests/${tid}${n ? '?withResults=true' : ''}`); toast('Test deleted.', 'success'); location.hash = '#/admin/tests'; return null;
    },
  };
  $$('[data-a]').forEach((b) => b.addEventListener('click', async () => {
    try { const r = await withBusy(b, act[b.dataset.a]); if (r) { toast('Done.', 'success'); reload(); } } catch (e) { toast(e.message, 'error'); }
  }));
  $('#settings').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = formData(e.target);
    try {
      await put(`/admin/tests/${tid}`, { title: f.title.trim(), durationMinutes: Number(f.durationMinutes), batchIds: f.batchIds || [], availableUntil: f.availableUntil ? new Date(f.availableUntil).toISOString() : null });
      toast('Saved.', 'success'); reload();
    } catch (err) { toast(err.message, 'error'); }
  });
  const strip = (q) => ({ question: q.question, options: q.options, correct_answer: q.correct_answer, explanation: q.explanation, difficulty: q.difficulty, concept: q.concept });
  $$('[data-rm]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: `Remove question ${Number(b.dataset.rm) + 1}?`, body: '', confirm: 'Remove', tone: 'danger' }))) return;
    try { await put(`/admin/tests/${tid}`, { questions: t.questions.filter((_, i) => i !== Number(b.dataset.rm)).map(strip) }); reload(); } catch (e) { toast(e.message, 'error'); }
  }));
  const questionForm = (q) => `<form id="qe" class="form"><label>Question<textarea name="question" rows="3">${esc(q.question)}</textarea></label>
    ${['A', 'B', 'C', 'D'].map((L) => `<label>Option ${L}<input name="o${L}" value="${esc(q.options[L])}"></label>`).join('')}
    <div class="grid three"><label>Correct<select name="correct">${['A', 'B', 'C', 'D'].map((L) => `<option ${L === q.correct_answer ? 'selected' : ''}>${L}</option>`).join('')}</select></label>
    <label>Difficulty<select name="difficulty">${['easy', 'medium', 'hard'].map((d) => `<option ${d === q.difficulty ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
    <label>Concept<input name="concept" value="${esc(q.concept)}"></label></div>
    <label>Explanation<textarea name="explanation" rows="3">${esc(q.explanation)}</textarea></label></form>`;
  $('#addq')?.addEventListener('click', async () => {
    const blank = { question: '', options: { A: '', B: '', C: '', D: '' }, correct_answer: 'A', difficulty: t.difficulty === 'mixed' ? 'medium' : t.difficulty, concept: t.topic, explanation: '' };
    if (!(await confirmDialog({ title: `Add question ${t.questions.length + 1}`, confirm: 'Add', body: questionForm(blank) }))) return;
    const v = window.__lastQe; delete window.__lastQe;
    const added = { question: v.question, options: { A: v.oA, B: v.oB, C: v.oC, D: v.oD }, correct_answer: v.correct, explanation: v.explanation, difficulty: v.difficulty, concept: v.concept };
    try { await put(`/admin/tests/${tid}`, { questions: [...t.questions.map(strip), added] }); toast('Question added.', 'success'); reload(); } catch (e) { toast(e.message, 'error'); }
  });
  $$('[data-edit]').forEach((b) => b.addEventListener('click', async () => {
    const i = Number(b.dataset.edit); const q = t.questions[i];
    const ok = await confirmDialog({
      title: `Edit question ${i + 1}`, confirm: 'Save',
      body: `<form id="qe" class="form"><label>Question<textarea name="question" rows="3">${esc(q.question)}</textarea></label>
        ${['A', 'B', 'C', 'D'].map((L) => `<label>Option ${L}<input name="o${L}" value="${esc(q.options[L])}"></label>`).join('')}
        <div class="grid three"><label>Correct<select name="correct">${['A', 'B', 'C', 'D'].map((L) => `<option ${L === q.correct_answer ? 'selected' : ''}>${L}</option>`).join('')}</select></label>
        <label>Difficulty<select name="difficulty">${['easy', 'medium', 'hard'].map((d) => `<option ${d === q.difficulty ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
        <label>Concept<input name="concept" value="${esc(q.concept)}"></label></div>
        <label>Explanation<textarea name="explanation" rows="3">${esc(q.explanation)}</textarea></label></form>`,
    });
    if (!ok) return;
    const f = window.__lastQe; delete window.__lastQe;
    const edited = { question: f.question, options: { A: f.oA, B: f.oB, C: f.oC, D: f.oD }, correct_answer: f.correct, explanation: f.explanation, difficulty: f.difficulty, concept: f.concept };
    try { await put(`/admin/tests/${tid}`, { questions: t.questions.map((x, k) => (k === i ? edited : strip(x))) }); toast('Question saved.', 'success'); reload(); } catch (e) { toast(e.message, 'error'); }
  }));
});
// Capture the edit form values just before the modal closes.
document.addEventListener('click', (e) => {
  const qe = document.getElementById('qe');
  if (qe && e.target.matches('.modal [data-v="1"]')) window.__lastQe = formData(qe);
}, true);

// ---------------- Leaderboard ----------------
route('/admin/leaderboard', 'admin', async () => {
  const m = await meta();
  const f = { batchId: m.batches[0]?.id, period: 'all' };
  async function load() {
    const b = await get(`/admin/leaderboard${qs(f)}`);
    render(`<div class="toolbar"><select id="lb" aria-label="Batch">${m.batches.map((x) => `<option value="${esc(x.id)}" ${x.id === f.batchId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
</div>`
      + boardView(b, { title: `${b.batch.name} leaderboard`, period: f.period })
      + (b.unmatched?.length ? `<section class="card"><h2 class="h3">Accounts not on the roster (${b.unmatched.length})</h2><p class="small muted">These students signed in to Code Init but their name does not match the batch roster in the task tracker, so they are not on the leaderboard. Fix the name in the roster or in their account.</p><ul class="small">${b.unmatched.map((u) => `<li>${esc(u.name)} · ${u.tests} test(s)</li>`).join('')}</ul></section>` : ''));
    $('#lb').addEventListener('change', (e) => { f.batchId = e.target.value; load(); });
    $$('[data-p]').forEach((x) => x.addEventListener('click', () => { f.period = x.dataset.p; load(); }));
  }
  await load();
});

// ---------------- Batches ----------------
route('/admin/batches', 'admin', async () => {
  const [{ batches: allBatches }, m] = await Promise.all([get('/admin/batches'), meta(true)]);
  const batches = onlyBatch(allBatches);
  render(`<h1>Batches</h1>
  <p class="small muted">Set what each batch is learning now. Students see it on their dashboard, and the AI test generator uses it as the default topic.</p>
  <section class="batch-grid">${batches.map((b) => `<article class="card batch">
    <div class="card-head"><h2 class="h3">${esc(b.name)}</h2>${b.currentTopic ? `<span class="badge blue">${esc(b.currentTopic)}</span>` : '<span class="badge grey">No topic</span>'}</div>
    <form class="form topic-form" data-batch="${esc(b.id)}">
      <label>Current topic<input name="topic" list="topics-b" maxlength="80" value="${esc(b.currentTopic || '')}" placeholder="e.g. Kubernetes"></label>
      <label>Subtopics <small class="muted">(comma separated)</small><input name="subtopics" maxlength="600" value="${esc((b.currentSubtopics || []).join(', '))}" placeholder="Deployments, Services"></label>
      ${b.topicUpdatedAt ? `<p class="small muted">Updated ${esc(fmtDateTime(b.topicUpdatedAt))}</p>` : ''}
      <div class="actions"><button class="btn sm">Save topic</button><a class="btn primary sm" href="#/admin/generate?batch=${esc(b.id)}">✨ Create test for ${esc(b.name)}</a></div>
    </form>
    <dl class="kv"><dt>Students</dt><dd>${b.studentCount}</dd><dt>Active</dt><dd>${b.activeStudents}</dd><dt>Average score</dt><dd>${pct(b.averageScore)}</dd><dt>Completion</dt><dd>${pct(b.completionRate)}</dd></dl>
    <p class="small">${b.todaysTest ? `Today: <a href="#/admin/tests/${esc(b.todaysTest.id)}">${esc(b.todaysTest.title)}</a> · ${pct(b.todaysTest.completion)} completed` : '<span class="muted">No test open today</span>'}</p>
    <a class="btn ghost sm" href="#/admin/students?batch=${esc(b.id)}">View students</a></article>`).join('')}</section>
  <datalist id="topics-b">${m.topics.map((t) => `<option value="${esc(t)}">`).join('')}</datalist>`);
  $$('.topic-form').forEach((form) => form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button');
    try {
      await withBusy(btn, () => put(`/admin/batches/${encodeURIComponent(form.dataset.batch)}/topic`, {
        topic: form.topic.value.trim() || null,
        subtopics: form.subtopics.value.split(',').map((x) => x.trim()).filter(Boolean),
      }));
      metaCache = null;
      toast('Topic saved.', 'success');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (err) { toast(err.message, 'error'); }
  }));
});

// ---------------- Students ----------------
route('/admin/students', 'admin', async () => {
  const m = await meta();
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const filter = { batchId: params.get('batch') || ONLY_BATCH, mode: '', status: '', search: '' };
  render(`<div class="page-head"><h1>Students</h1><button class="btn primary" id="add">+ Add student</button></div>
  <p class="small muted">Students sign in from their batch portal. The first time they open Code Init they are added automatically to that portal's batch.</p>
  <div class="toolbar"><input type="search" id="s" placeholder="Search name or email" aria-label="Search students">
    <select id="b" aria-label="Batch">${m.batches.map((b) => `<option value="${esc(b.id)}" ${b.id === filter.batchId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>
    <select id="mo" aria-label="Mode"><option value="">All</option><option value="online">Online</option><option value="offline">Offline</option></select>
    <select id="st" aria-label="Status"><option value="">Any status</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
  <section class="card" id="slist"></section>`);
  let timer;
  async function load() {
    $('#slist').innerHTML = '<div class="spinner"></div>';
    try {
      const { students } = await get(`/admin/students${qs(filter)}`);
      $('#slist').innerHTML = students.length ? `<p class="small muted">${students.length} enrollment(s)</p><div class="table-wrap"><table><thead><tr><th>Name</th><th>Batch</th><th>Mode</th><th>Status</th><th>Tests</th><th>Avg</th><th>Last sign-in</th><th></th></tr></thead><tbody>
        ${students.map((s) => `<tr><td><strong>${esc(s.name)}</strong><div class="small muted">${esc(s.email)}</div></td><td>${esc(s.batch.name)}</td><td>${esc(cap(s.mode))}</td>
        <td>${s.status === 'active' ? '<span class="badge green">Active</span>' : '<span class="badge grey">Inactive</span>'}</td><td>${s.testsCompleted}</td><td>${s.averageScore != null ? pct(s.averageScore) : '-'}</td>
        <td class="small">${esc(fmtDateTime(s.lastLoginAt))}</td><td><a class="btn ghost sm" href="#/admin/students/${esc(s.id)}">Open</a></td></tr>`).join('')}</tbody></table></div>`
        : empty('👥', 'No students found');
    } catch (e) { $('#slist').innerHTML = `<div class="alert error">${esc(e.message)}</div>`; }
  }
  $('#s').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { filter.search = e.target.value.trim(); load(); }, 250); });
  $('#b').addEventListener('change', (e) => { filter.batchId = e.target.value; load(); });
  $('#mo').addEventListener('change', (e) => { filter.mode = e.target.value; load(); });
  $('#st').addEventListener('change', (e) => { filter.status = e.target.value; load(); });
  $('#add').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Add student', confirm: 'Add',
      body: `<form id="sf" class="form"><label>Name<input name="name" required maxlength="120"></label><label>Email<input name="email" type="email" required></label>
        <label>Phone (optional)<input name="phone" maxlength="20"></label>
        <div class="grid two"><label>Batch<select name="batchId">${m.batches.map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select></label>
        <label>Mode<select name="mode"><option value="online">Online</option><option value="offline">Offline</option></select></label></div>
        <p class="small muted">A login is created in that batch portal's Firebase project. The temporary password is shown once.</p></form>`,
    });
    if (!ok) return;
    const f = window.__lastSf; delete window.__lastSf;
    try {
      const r = await post('/admin/students', { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() || null, batchId: f.batchId, mode: f.mode });
      if (r.temporaryPassword) await confirmDialog({ title: 'Student added', confirm: 'Done', cancel: 'Close', body: `<p>Temporary portal password for <strong>${esc(r.student.email)}</strong>:</p><p class="code">${esc(r.temporaryPassword)}</p><p class="small muted">Shown only once.</p>` });
      else toast(r.existingFirebaseAccount ? 'Linked to the existing portal account.' : 'Student added.', 'success');
      load();
    } catch (e) { toast(e.message, 'error'); }
  });
  load();
});
document.addEventListener('click', (e) => {
  const sf = document.getElementById('sf');
  if (sf && e.target.matches('.modal [data-v="1"]')) window.__lastSf = formData(sf);
}, true);

route('/admin/students/:id', 'admin', async ({ id }) => {
  const [d, m] = await Promise.all([get(`/admin/students/${encodeURIComponent(id)}`), meta()]);
  const s = d.student; const p = d.progress.stats;
  render(`<a class="back" href="#/admin/students">← Students</a>
  <div class="page-head"><div><h1 class="h2">${esc(s.name)}</h1><p class="muted small">${esc(s.email)} · ${esc(s.batch.name)} · ${esc(cap(s.mode))}${s.otherEnrollments ? ` · also in ${s.otherEnrollments} other batch(es)` : ''}</p></div>
    ${s.status === 'active' ? '<span class="badge green">Active</span>' : '<span class="badge grey">Inactive</span>'}</div>
  <section class="stats"><div class="stat"><span>Completed</span><strong>${p.completedTests} / ${p.totalTests}</strong></div><div class="stat"><span>Average</span><strong>${pct(p.averageScore)}</strong></div>
    <div class="stat"><span>Streak</span><strong>🔥 ${p.currentStreak}</strong></div><div class="stat"><span>Best</span><strong>${pct(p.highestScore)}</strong></div></section>
  <form class="card form" id="ef"><h2 class="h3">Edit</h2><div class="grid two"><label>Name<input name="name" value="${esc(s.name)}" maxlength="120"></label><label>Phone<input name="phone" value="${esc(s.phone || '')}" maxlength="20"></label>
    <label>Batch<select name="batchId">${m.batches.map((b) => `<option value="${esc(b.id)}" ${b.id === s.batch.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>
    <label>Mode<select name="mode">${['online', 'offline'].map((x) => `<option value="${x}" ${x === s.mode ? 'selected' : ''}>${cap(x)}</option>`).join('')}</select></label></div>
    <div class="actions"><button class="btn primary">Save</button><button type="button" class="btn ${s.status === 'active' ? 'danger' : ''}" id="toggle">${s.status === 'active' ? 'Deactivate' : 'Reactivate'}</button>
    <button type="button" class="btn ghost" id="reset">Send password reset</button></div></form>
  <div class="grid two"><section class="card"><h2 class="h3">Topics</h2>${hbars(d.progress.topicPerformance.map((t) => ({ label: t.name, value: t.percentage })))}</section>
  <section class="card"><h2 class="h3">Weak concepts</h2>${hbars(d.progress.weakTopics.map((t) => ({ label: t.name, value: t.percentage })))}</section></div>
  <section class="card"><h2 class="h3">Results</h2>${resultsTable(d.results)}</section>`);
  const sid = encodeURIComponent(s.id);
  const reload = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  $('#ef').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = formData(e.target);
    try {
      const r = await put(`/admin/students/${sid}`, { name: f.name.trim(), phone: f.phone.trim() || null, batchId: f.batchId, mode: f.mode });
      if (r.temporaryPassword) await confirmDialog({ title: 'Moved', confirm: 'Done', body: `<p>New portal password in ${esc(r.movedToFirebaseProject)}:</p><p class="code">${esc(r.temporaryPassword)}</p>` });
      toast('Saved.', 'success'); reload();
    } catch (err) { toast(err.message, 'error'); }
  });
  $('#toggle').addEventListener('click', async () => {
    try { await put(`/admin/students/${sid}`, { status: s.status === 'active' ? 'inactive' : 'active' }); reload(); } catch (e) { toast(e.message, 'error'); }
  });
  $('#reset').addEventListener('click', async () => {
    try {
      const r = await post(`/admin/students/${sid}/reset-password`);
      if (r.resetEmailSent) toast(`Password reset email sent to ${r.email}.`, 'success');
      else await confirmDialog({ title: 'Temporary password', confirm: 'Done', body: `<p class="code">${esc(r.temporaryPassword)}</p>` });
    } catch (e) { toast(e.message, 'error'); }
  });
});

// ---------------- Results ----------------
function resultsTable(results) {
  return results.length ? `<div class="table-wrap"><table><thead><tr><th>Student</th><th>Batch</th><th>Test</th><th>Score</th><th>Correct</th><th>Time</th><th>Completed</th><th></th></tr></thead><tbody>
    ${results.map((r) => `<tr><td>${esc(r.student)}</td><td>${esc(r.batch)}</td><td>${esc(r.test)}</td><td><span class="score ${scoreTone(r.percentage)}">${pct(r.percentage)}</span></td>
    <td>${r.correct}/${r.total}</td><td>${fmtDuration(r.timeTakenSeconds)}</td><td class="small">${esc(fmtDateTime(r.completedAt))}</td><td><a class="btn ghost sm" href="#/admin/results/${esc(r.attemptId)}">View</a></td></tr>`).join('')}</tbody></table></div>`
    : empty('📭', 'No results yet');
}

route('/admin/results', 'admin', async () => {
  const [m, { tests }] = await Promise.all([meta(), get('/admin/tests')]);
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const f = { testId: params.get('test') || '', batchId: ONLY_BATCH };
  render(`<h1>Results</h1><div class="toolbar">
    <select id="rt" aria-label="Test"><option value="">All tests</option>${tests.map((t) => `<option value="${esc(t.id)}" ${t.id === f.testId ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select>
    <select id="rb" aria-label="Batch">${m.batches.map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select>
    <button class="btn ghost" id="csv">Export CSV</button></div><section class="card" id="rl"></section>`);
  let rows = [];
  const load = async () => { rows = (await get(`/admin/results${qs(f)}`)).results; $('#rl').innerHTML = resultsTable(rows); };
  $('#rt').addEventListener('change', (e) => { f.testId = e.target.value; load(); });
  $('#rb').addEventListener('change', (e) => { f.batchId = e.target.value; load(); });
  $('#csv').addEventListener('click', () => {
    const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
    const csv = [['Student', 'Batch', 'Test', 'Topic', 'Percentage', 'Correct', 'Wrong', 'Skipped', 'Total', 'Seconds', 'Completed'].map(cell).join(',')]
      .concat(rows.map((r) => [r.student, r.batch, r.test, r.topic, r.percentage, r.correct, r.wrong, r.skipped, r.total, r.timeTakenSeconds, r.completedAt].map(cell).join(','))).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'results.csv'; a.click(); URL.revokeObjectURL(a.href);
  });
  await load();
});

route('/admin/results/:attemptId', 'admin', async ({ attemptId }) => {
  const { result } = await get(`/admin/results/${encodeURIComponent(attemptId)}`);
  render(resultView(result, { back: '#/admin/results', admin: true })); bindReview(result);
});

// ---------------- Analytics ----------------
route('/admin/analytics', 'admin', async () => {
  const [m, { tests }] = await Promise.all([meta(), get('/admin/tests')]);
  const f = { from: '', to: '', batchId: ONLY_BATCH, topic: '', testId: '' };
  render(`<h1>Analytics</h1><form class="toolbar" id="af">
    <label class="sm-label">From<input type="date" name="from"></label><label class="sm-label">To<input type="date" name="to"></label>
    <select name="batchId" aria-label="Batch">${m.batches.map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select>
    <select name="topic" aria-label="Topic"><option value="">All topics</option>${m.topics.map((t) => `<option>${esc(t)}</option>`).join('')}</select>
    <select name="testId" aria-label="Test"><option value="">All tests</option>${tests.map((t) => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select></form><div id="ab"></div>`);
  async function load() {
    $('#ab').innerHTML = '<div class="spinner"></div>';
    try {
      const a = await get(`/admin/analytics${qs(f)}`); const o = a.overview;
      $('#ab').innerHTML = `<section class="stats"><div class="stat"><span>Completed</span><strong>${o.testsCompleted}</strong></div><div class="stat"><span>Average</span><strong>${pct(o.averageScore)}</strong></div>
        <div class="stat"><span>Completion rate</span><strong>${pct(o.completionRate)}</strong></div><div class="stat"><span>Active this week</span><strong>${o.activeThisWeek}</strong></div></section>
      <div class="grid two"><section class="card"><h2 class="h3">Daily completions</h2>${vbars(a.daily.map((x) => ({ label: shortDay(x.date), value: x.completions })))}</section>
      <section class="card"><h2 class="h3">Average score over time</h2>${line(a.daily.map((x) => ({ label: shortDay(x.date), value: x.averageScore })))}</section>
      <section class="card"><h2 class="h3">Batch performance</h2>${hbars(a.batchPerformance.map((b) => ({ label: b.name, value: b.averageScore, sub: `${b.attempts} attempts` })))}</section>
      <section class="card"><h2 class="h3">Topic performance</h2>${hbars(a.topicPerformance.map((t) => ({ label: t.name, value: t.averageScore || 0, sub: `${t.attempts} attempts` })))}</section>
      <section class="card"><h2 class="h3">Difficulty</h2>${hbars(a.difficultyPerformance.map((t) => ({ label: cap(t.name), value: t.percentage })))}</section>
      <section class="card"><h2 class="h3">Weak concepts</h2>${hbars(a.weakTopics.map((t) => ({ label: t.name, value: t.percentage })))}</section></div>
      <section class="card"><h2 class="h3">Batch weak topics</h2><div class="batch-grid">${onlyBatch(a.batchWeakTopics).map((b) => `<div><h3 class="h4">${esc(b.batch)}</h3>${b.topics.length ? `<ul class="small">${b.topics.map((t) => `<li>${esc(t.name)} - ${pct(t.percentage)}</li>`).join('')}</ul>` : '<p class="small muted">None</p>'}</div>`).join('')}</div></section>
      <section class="card"><h2 class="h3">Hardest questions</h2>${a.hardestQuestions.length ? `<ul class="list">${a.hardestQuestions.map((q) => `<li><div><strong>${esc(q.question)}</strong><div class="small muted">${esc(q.test)} · ${esc(q.concept)} · ${q.attempts} attempts</div></div><span class="score ${scoreTone(q.successRate)}">${pct(q.successRate)}</span></li>`).join('')}</ul>` : empty('🧩', 'No data yet')}</section>
      <section class="card"><h2 class="h3">Students</h2>${a.studentPerformance.length ? `<div class="table-wrap"><table><thead><tr><th>Student</th><th>Batch</th><th>Tests</th><th>Average</th><th>Last activity</th></tr></thead><tbody>${a.studentPerformance.map((s) => `<tr><td><a href="#/admin/students/${esc(s.id)}">${esc(s.name)}</a></td><td>${esc(s.batch)}</td><td>${s.tests}</td><td>${pct(s.averageScore)}</td><td class="small">${esc(fmtDateTime(s.lastActivity))}</td></tr>`).join('')}</tbody></table></div>` : empty('👥', 'No data yet')}</section>`;
    } catch (e) { $('#ab').innerHTML = `<div class="alert error">${esc(e.message)}</div>`; }
  }
  $('#af').addEventListener('change', (e) => { f[e.target.name] = e.target.value; load(); });
  await load();
});

// ---------------- Settings: AI, portals, schedules, password ----------------
route('/admin/settings', 'admin', async () => {
  const [ai, fb, sch, m] = await Promise.all([get('/admin/ai/settings'), get('/admin/firebase'), get('/admin/schedules'), meta(true)]);
  const provs = ai.providers.filter((p) => !p.demo);
  render(`<h1>Settings</h1>
  <form class="card form" id="aif"><h2 class="h3">AI providers</h2>
    <label class="check"><input type="checkbox" name="generationEnabled" ${ai.generationEnabled ? 'checked' : ''}> Allow AI generation</label>
    <label>AUTO fallback order <small class="muted">(comma separated)</small><input name="fallbackOrder" value="${esc(ai.fallbackOrder.join(', '))}"></label>
    <div class="alert auto-info"><strong>How Auto works:</strong> ${ai.fallbackOrder.filter((id) => provs.find((p) => p.id === id && p.configured && p.enabled)).map((id) => { const p = provs.find((x) => x.id === id); return `<b>${esc(p.label)}</b> (${esc((p.model && p.model !== 'auto' ? [p.model] : p.models.filter((m) => m !== 'auto')).join(' → '))})`; }).join(' → then ') || 'no provider has a key yet'}. If a model fails or hits its limit, the next one is used automatically. Models your key cannot use are skipped.</div>
    ${ai.recentGenerations?.[0] ? `<p class="small muted">Last generation: ${esc(ai.recentGenerations[0].provider_used || '-')} · ${esc(ai.recentGenerations[0].model || '-')} · ${esc(ai.recentGenerations[0].status)} · ${esc(fmtDateTime(ai.recentGenerations[0].created_at))}</p>` : ''}
    ${provs.map((p) => `<fieldset class="prov"><legend>${esc(p.label)}</legend>
      <p class="small">${p.configured ? `<span class="badge green">Key set</span> <span class="muted">(${esc(p.keySource === 'env' ? 'Cloudflare secret' : 'saved, encrypted')})</span>` : '<span class="badge grey">No key</span>'}
      ${p.lastStatus ? ` · Last check: ${esc(p.lastStatus)}` : ''}</p>
      <div class="grid three"><label class="check"><input type="checkbox" name="en_${esc(p.id)}" ${p.enabled ? 'checked' : ''}> Enabled</label>
      <label>Model<select name="model_${esc(p.id)}">${[...new Set(['auto', ...(p.models || []), p.model].filter(Boolean))].map((x) => `<option value="${esc(x)}" ${x === (p.model || 'auto') ? 'selected' : ''}>${x === 'auto' ? `Auto (best first: ${esc((p.models || []).filter((mm) => mm !== 'auto').join(' → '))})` : esc(x)}</option>`).join('')}</select></label>
      <label>New API key <small class="muted">(never shown)</small><input name="key_${esc(p.id)}" type="password" autocomplete="off" placeholder="${p.configured ? '•••••••• (leave blank to keep)' : 'Paste key'}"></label></div>
      <button type="button" class="btn ghost sm" data-test="${esc(p.id)}">Test connection</button></fieldset>`).join('')}
    <button class="btn primary">Save AI settings</button></form>

  <section class="card"><h2 class="h3">Batch portals (sign-in)</h2><p class="small muted">Students open Code Init from these portals. Only these Firebase projects are accepted.</p>
    <div class="table-wrap"><table><thead><tr><th>Batch</th><th>Mode</th><th>Firebase project</th><th>Portal</th><th></th></tr></thead><tbody>
    ${onlyBatch(fb.batches, (b) => b.batch.id).flatMap((b) => b.slots.filter((s) => s.configured).map((s) => `<tr><td>${esc(b.batch.name)}</td><td>${esc(cap(s.mode))}</td><td>${s.configured ? esc(s.projectId) : '<span class="muted">not connected</span>'}</td>
      <td>${s.portalUrl ? `<a href="${esc(s.portalUrl)}" rel="noopener" target="_blank">${esc(s.portalUrl.replace('https://', ''))}</a>` : '-'}</td>
      <td>${s.configured ? `<button class="btn ghost sm" data-fbt="${esc(b.batch.id)}/${esc(s.mode)}">Test</button>` : ''}</td></tr>`)).join('')}</tbody></table></div></section>

  <section class="card"><h2 class="h3">Daily automation</h2>${sch.schedulerEnabled ? '' : '<p class="small muted">The scheduler is off (ENABLE_SCHEDULER=false). Schedules are saved but will not run until it is turned on.</p>'}
    ${sch.schedules.length ? `<ul class="list">${sch.schedules.map((s) => `<li><div><strong>${esc(s.name)}</strong><div class="small muted">${esc(s.topic)} · ${s.questionCount} Q · generate ${esc(s.generateTime)} · publish ${esc(s.publishTime)} · ${s.autoPublish ? 'auto-publish' : 'needs review'}${s.enabled ? '' : ' · paused'}</div></div>
      <button class="btn ghost sm" data-sdel="${esc(s.id)}">Delete</button></li>`).join('')}</ul>` : '<p class="muted small">No schedules.</p>'}
    <details><summary>Add schedule</summary><form class="form" id="sf2">
      <div class="grid two"><label>Name<input name="name" required></label><label>Topic<input name="topic" required list="topics2"><datalist id="topics2">${m.topics.map((t) => `<option value="${esc(t)}">`).join('')}</datalist></label></div>
      <div class="grid three"><label>Difficulty<select name="difficulty">${['easy', 'medium', 'hard', 'mixed'].map((d) => `<option ${d === 'medium' ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
      <label>Questions<input name="questionCount" type="number" min="1" max="50" value="25"></label><label>Duration<input name="durationMinutes" type="number" min="1" max="300" value="30"></label>
      <label>Generate at<input name="generateTime" type="time" value="06:00"></label><label>Publish at<input name="publishTime" type="time" value="08:45"></label>
      <label class="check"><input type="checkbox" name="autoPublish"> Auto-publish if fully valid</label></div>
      <fieldset><legend>Batches</legend>${batchChecks(m.batches)}</fieldset>
      <fieldset><legend>Days</legend><div class="checks">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => `<label class="check"><input type="checkbox" name="days" value="${i}" ${i ? 'checked' : ''}> ${d}</label>`).join('')}</div></fieldset>
      <button class="btn">Add schedule</button></form></details></section>

  <form class="card form" id="pw"><h2 class="h3">Change my password</h2><div class="grid two"><label>Current<input name="currentPassword" type="password" autocomplete="current-password" required></label>
    <label>New (min 8)<input name="newPassword" type="password" autocomplete="new-password" minlength="8" required></label></div><button class="btn">Change password</button></form>`);

  const reload = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  $('#aif').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = formData(e.target);
    const body = { generationEnabled: f.generationEnabled, fallbackOrder: f.fallbackOrder.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
      providers: provs.map((p) => { const o = { id: p.id, enabled: f[`en_${p.id}`] }; if (f[`model_${p.id}`].trim()) o.model = f[`model_${p.id}`].trim(); if (f[`key_${p.id}`].trim()) o.apiKey = f[`key_${p.id}`].trim(); return o; }) };
    try { await put('/admin/ai/settings', body); toast('AI settings saved.', 'success'); reload(); } catch (err) { toast(err.message, 'error'); }
  });
  $$('[data-test]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.test; const key = $(`[name="key_${id}"]`).value.trim(); const model = $(`[name="model_${id}"]`).value.trim();
    try {
      const r = await withBusy(b, () => post('/admin/ai/test-connection', { provider: id, ...(key ? { apiKey: key } : {}), ...(model ? { model } : {}) }));
      toast(r.ok ? `${id}: connected ✓ (${r.model})` : `${id}: ${r.message}`, r.ok ? 'success' : 'error');
    } catch (err) { toast(err.message, 'error'); }
  }));
  $$('[data-fbt]').forEach((b) => b.addEventListener('click', async () => {
    try { const r = await withBusy(b, () => post(`/admin/firebase/${b.dataset.fbt}/test`)); toast(r.message, r.ok ? 'success' : 'error'); } catch (err) { toast(err.message, 'error'); }
  }));
  $$('[data-sdel]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: 'Delete schedule?', body: '', confirm: 'Delete', tone: 'danger' }))) return;
    try { await del(`/admin/schedules/${encodeURIComponent(b.dataset.sdel)}`); reload(); } catch (err) { toast(err.message, 'error'); }
  }));
  $('#sf2').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = formData(e.target);
    try {
      await post('/admin/schedules', { name: f.name.trim(), topic: f.topic.trim(), subtopics: [], difficulty: f.difficulty, questionCount: Number(f.questionCount), durationMinutes: Number(f.durationMinutes),
        batchIds: f.batchIds || [], provider: 'auto', generateTime: f.generateTime, publishTime: f.publishTime, days: (f.days || []).map(Number), autoPublish: f.autoPublish, enabled: true });
      toast('Schedule added.', 'success'); reload();
    } catch (err) { toast(err.message, 'error'); }
  });
  $('#pw').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = formData(e.target);
    try { await post('/auth/change-password', f); toast('Password changed.', 'success'); e.target.reset(); } catch (err) { toast(err.message, 'error'); }
  });
});

document.addEventListener('click', (e) => {
  const nt = document.getElementById('nt');
  if (nt && e.target.matches('.modal [data-v="1"]')) window.__lastNt = formData(nt);
}, true);
