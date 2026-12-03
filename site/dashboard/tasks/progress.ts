// Static-task progress shared by the Tasks hub (tasks-hub.ts) and the Static tasks list (static/static-tasks.ts).
// A topic has 3 steps per subtopic (write, fix, test) and a 3-step Day review (fix, write, quiz).
export const stepsInTopic = (subtopics: number) => subtopics * 3 + 3;

/** The topic to continue: the last one worked on if it isn't finished, else the next unfinished one after it (0 = all finished). */
export function nextTopic(count: number, open: (t: number) => boolean, last = 0): number {
  if (last && open(last)) return last;
  for (let i = 1; i <= count; i++) {
    const t = ((last + i - 1) % count) + 1;
    if (open(t)) return t;
  }
  return 0;
}

const millis = (record) => record?.completedAt?.toMillis?.() ?? 0;
/** The topic of the most recently finished subtopic step or quiz in the account's task results (0 if none). */
export function lastTopic(subs: Map<string, any>, quizzes: Map<any, any>): number {
  let latest = 0, topic = 0;
  for (const r of subs.values()) if (millis(r) > latest) { latest = millis(r); topic = Number(r.day); }
  for (const r of quizzes.values()) if (millis(r) > latest) { latest = millis(r); topic = Number(r.quiz); }
  return topic;
}

const PLAY = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>';

/** The "Continue" banner: kicker, title, a meta line, a progress bar (0–1) and an action label. */
export function continueCard({ href, kicker, title, meta, progress, action }: {
  href: string; kicker: string; title: string; meta: string; progress: number; action: string;
}): HTMLAnchorElement {
  const card = document.createElement("a");
  card.className = "tk-continue";
  card.href = href;
  card.innerHTML = `<span class="tk-continue-icon">${PLAY}</span>`
    + '<span class="tk-continue-copy"><span class="tk-continue-kicker"></span><strong></strong><span class="tk-continue-meta"></span></span>'
    + '<span class="tk-continue-bar" aria-hidden="true"><span></span></span>'
    + '<span class="primary-action tk-continue-go"><span></span> <span aria-hidden="true">→</span></span>';
  card.querySelector(".tk-continue-kicker").textContent = kicker;
  card.querySelector(".tk-continue-copy strong").textContent = title;
  card.querySelector(".tk-continue-meta").textContent = meta;
  card.querySelector<HTMLElement>(".tk-continue-bar span").style.width = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`;
  card.querySelector(".tk-continue-go span").textContent = action;
  return card;
}
