// Downloadable test paper: a self-contained HTML file (question, options, the student's answer,
// correct answer, explanation). Opens in any browser and prints cleanly to PDF.
import { esc, fmtDateTime, fmtDuration, cap } from './ui.js';

export function paperHtml(r) {
  const s = r.score;
  const q = r.questions.map((x) => `
    <section class="q ${x.isCorrect ? 'ok' : x.selected ? 'bad' : 'skip'}">
      <h3>Q${x.number}. ${esc(x.question)}</h3>
      <ol type="A">${['A', 'B', 'C', 'D'].map((L) => `<li class="${L === x.correctAnswer ? 'right' : L === x.selected ? 'wrong' : ''}">${esc(x.options[L])}${L === x.correctAnswer ? ' <b>✓ correct</b>' : ''}${L === x.selected && L !== x.correctAnswer ? ' <b>✗ your answer</b>' : ''}</li>`).join('')}</ol>
      <p class="meta">Your answer: <b>${x.selected ? esc(x.selected) : 'not answered'}</b> · Correct: <b>${esc(x.correctAnswer)}</b> · ${esc(x.concept)} · ${esc(cap(x.difficulty))}</p>
      <p class="exp"><b>Explanation:</b> ${esc(x.explanation)}</p>
    </section>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(r.test.title)} - test paper</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body{font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;max-width:860px;margin:24px auto;padding:0 18px}
  header{border-bottom:2px solid #4338ca;padding-bottom:12px;margin-bottom:18px} h1{margin:0 0 4px;font-size:22px} .sub{color:#64748b}
  .score{display:flex;gap:18px;flex-wrap:wrap;margin-top:10px;font-weight:600} .score span{background:#eef2ff;border-radius:8px;padding:4px 10px}
  .q{border:1px solid #e2e8f0;border-left:5px solid #94a3b8;border-radius:10px;padding:12px 16px;margin:0 0 14px;break-inside:avoid}
  .q.ok{border-left-color:#16a34a}.q.bad{border-left-color:#dc2626} h3{font-size:15.5px;margin:0 0 8px;white-space:pre-wrap}
  ol{margin:0 0 8px;padding-left:22px} li{margin:3px 0;padding:2px 6px;border-radius:6px} li.right{background:#dcfce7} li.wrong{background:#fee2e2}
  .meta{color:#475569;font-size:13px;margin:4px 0} .exp{background:#f8fafc;border-radius:8px;padding:8px 10px;margin:6px 0 0;white-space:pre-wrap}
  footer{color:#94a3b8;font-size:12px;margin-top:20px;text-align:center}
  .toolbar{position:sticky;top:0;background:#fff;padding:10px 0;text-align:right;border-bottom:1px solid #e2e8f0;margin-bottom:12px}
  .toolbar button{font:inherit;font-weight:600;background:#4338ca;color:#fff;border:0;border-radius:8px;padding:9px 16px;cursor:pointer}
  @media print{body{margin:0}.toolbar{display:none}}
</style></head><body>
<div class="toolbar"><button type="button" onclick="window.print()">🖨 Print / Save as PDF</button></div>
<header><h1>${esc(r.test.title)}</h1>
<div class="sub">Cloud Init · ${esc(r.test.topic)} · ${esc(cap(r.test.difficulty))}${r.student ? ` · ${esc(r.student)}` : ''} · Submitted ${esc(fmtDateTime(r.submittedAt))}</div>
<div class="score"><span>Score ${s.correct}/${s.total} (${s.percentage}%)</span><span>Points ${s.correct}</span><span>Wrong ${s.wrong}</span><span>Skipped ${s.skipped}</span><span>Time ${fmtDuration(s.timeTakenSeconds)}</span></div></header>
${q}
<footer>Cloud Init</footer></body></html>`;
}

/** Open the paper in a new window and show the print dialog (choose "Save as PDF"). */
export function printPaper(r, win) {
  const w = win || window.open('', '_blank');
  if (!w) { downloadPaper(r); return; }
  w.document.open();
  w.document.write(paperHtml(r).replace('</body>', '<script>window.addEventListener("load",function(){setTimeout(function(){window.print();},300);});<\/script></body>'));
  w.document.close();
}

export function downloadPaper(r) {
  const name = `${r.test.title}-${(r.submittedAt || '').slice(0, 10)}`.replace(/[^\w.-]+/g, '_').slice(0, 80);
  const url = URL.createObjectURL(new Blob([paperHtml(r)], { type: 'text/html' }));
  const a = document.createElement('a');
  a.href = url; a.download = `${name}.html`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
