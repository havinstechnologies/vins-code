// Tasks hub (/dashboard/tasks/): the student's task points and progress, the topic to continue, and the static track's bar.
// Progress comes from the account (../task-sync.js, ../play-sync.js); the topic list is the static track's data file.
import { finishedDays, quizResults, subResults, POINTS_PER_TASK } from "./task-sync.js";
import { dynamicResults } from "../play-sync.js";
import { stepsInTopic, nextTopic, lastTopic, continueCard } from "./progress.js";

const hub = document.getElementById("tk-hub");
const number = new Intl.NumberFormat("en-IN");
const show = (id: string, value: string) => { const el = document.getElementById(id); if (el) el.textContent = value; };
const points = (records: Iterable<any>) => [...records].reduce((n, r) => n + (Number(r?.points) || 0), 0);

async function load() {
  const [{ TOPICS }, days, quizzes, subs, dynamic] = await Promise.all([
    import("./static/tasks-data.js"), finishedDays(), quizResults(), subResults(), dynamicResults().catch(() => []),
  ]);

  // Steps done per topic: subtopic steps ("T-S-kind"), the Day review quiz (topic T) and its two tasks (days 2T-1 and 2T).
  const doneIn = new Map<number, number>();
  const add = (t: number) => doneIn.set(t, (doneIn.get(t) || 0) + 1);
  for (const key of subs.keys()) add(Number(key.split("-")[0]));
  for (const t of quizzes.keys()) add(Number(t));
  for (const day of days) add(Math.ceil(Number(day) / 2));
  const all = (t: number) => stepsInTopic(TOPICS[t - 1].subtopics.length);
  const done = (t: number) => Math.min(doneIn.get(t) || 0, all(t));

  const topics = TOPICS.map((_, i) => i + 1);
  const totalSteps = topics.reduce((n, t) => n + all(t), 0);
  const doneSteps = topics.reduce((n, t) => n + done(t), 0);
  const finished = topics.filter((t) => done(t) === all(t)).length;

  show("tk-points", number.format(days.size * POINTS_PER_TASK + points(quizzes.values()) + points(subs.values()) + points(dynamic)));
  show("tk-steps", number.format(doneSteps));
  show("tk-steps-of", `of ${number.format(totalSteps)}`);
  show("tk-topics", String(finished));
  show("tk-topics-of", `of ${TOPICS.length}`);
  show("tk-dynamic", number.format(dynamic.length));
  show("tk-topic-count", String(TOPICS.length));
  show("tk-step-count", number.format(totalSteps));
  document.getElementById("tk-static-fill")?.style.setProperty("width", `${(doneSteps / totalSteps) * 100}%`);

  const t = nextTopic(TOPICS.length, (n) => done(n) < all(n), lastTopic(subs, quizzes));
  const card = t
    ? continueCard({
        href: `/dashboard/tasks/static/#topic-${t}`,
        kicker: done(t) ? "Continue where you left off" : doneSteps ? "Up next" : "Start here",
        title: `Topic ${t} · ${TOPICS[t - 1].title}`,
        meta: `${done(t)} of ${all(t)} steps done · ${TOPICS[t - 1].subtopics.length} subtopics and a Day review`,
        progress: done(t) / all(t),
        action: done(t) ? "Continue" : "Start",
      })
    : continueCard({
        href: "/dashboard/tasks/static/", kicker: "All topics finished", title: "You've completed every static topic",
        meta: "Revisit any topic, or keep going with dynamic tasks.", progress: 1, action: "Review",
      });
  document.getElementById("tk-continue")?.replaceWith(card);
}

load().then(() => {
  hub.dataset.state = "ready";
}).catch((error) => {
  console.warn("[tasks] hub progress", error);
  hub.dataset.state = "error";
  show("tk-continue-title", "Open static tasks to keep practising");
  show("tk-continue-meta", "Your progress couldn't be loaded right now.");
}).finally(() => hub.removeAttribute("aria-busy"));
