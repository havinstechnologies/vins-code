// Content fetched from Firebase, so it can be changed without editing the site.
//   Firestore content/practice      → the practice problem list. Needs two fields:
//                                     problems: [{ id, title, path }, …]
//                                     ids:      ["id1", "id2", …]  (the same ids; the
//                                               security rules check saved progress against this)
//   Firestore content/games         → the games list
//   Firestore courses/{courseId}    → a course and its lessons. Fields:
//                                     title, summary, path, order,
//                                     lessons:   [{ id, title, summary, minutes }, …]
//                                     lessonIds: ["id1", "id2", …]  (the same ids; the
//                                                security rules check progress against this)
//   Firestore announcements/{id}    → notices shown to every signed-in user
//   Remote Config                   → small settings such as the banner text
// All of it is read-only for users; only you can change it in the Firebase console.
// If anything cannot be fetched, the built-in defaults below are used instead.
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import {
  fetchAndActivate,
  getRemoteConfig,
  getValue,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-remote-config.js";
import { FIRESTORE_DATABASE, PRACTICE_PROBLEMS } from "./user-data.js";

// Used when Firestore has no content/games document.
export const DEFAULT_GAMES = [
  {
    id: "architecture-layers",
    title: "Test your architecture instincts",
    description: "Review a complete AI system and challenge yourself to identify every layer.",
    link: "#architecture",
    cta: "Start a challenge",
  },
];

// Used when no courses have been added in Firestore.
export const DEFAULT_COURSES = [
  {
    id: "generative-ai-foundations",
    title: "Generative AI Foundations",
    summary: "Build a reliable language-model application from first principles.",
    path: "Generative AI",
    order: 1,
    lessons: [
      { id: "prompting", title: "Prompting and context", summary: "Write prompts that hold up in production.", minutes: 25 },
      { id: "embeddings", title: "Embeddings and vector search", summary: "Turn documents into searchable meaning.", minutes: 30 },
      { id: "rag", title: "Retrieval-augmented generation", summary: "Ground answers in your own data.", minutes: 35 },
      { id: "evaluation", title: "Evaluating model output", summary: "Score quality instead of guessing.", minutes: 30 },
      { id: "shipping", title: "Shipping to the cloud", summary: "Deploy, monitor and control cost.", minutes: 25 },
    ],
  },
  {
    id: "agentic-ai-systems",
    title: "Agentic AI Systems",
    summary: "Design agents that reason, use tools and run real workflows safely.",
    path: "Agentic AI",
    order: 2,
    lessons: [
      { id: "tool-calling", title: "Tool calling", summary: "Let a model act through your functions.", minutes: 30 },
      { id: "memory", title: "Memory and context", summary: "Keep the right history, drop the rest.", minutes: 25 },
      { id: "workflows", title: "Multi-step workflows", summary: "Plan, execute and recover from failure.", minutes: 35 },
      { id: "guardrails", title: "Guardrails and oversight", summary: "Keep a human in the loop where it matters.", minutes: 25 },
      { id: "observability", title: "Observability", summary: "See what your agent actually did.", minutes: 25 },
    ],
  },
  {
    id: "forward-deployed-delivery",
    title: "Forward Deployed Delivery",
    summary: "Take an AI solution into a customer environment and keep it running.",
    path: "Forward Deployed Engineering",
    order: 3,
    lessons: [
      { id: "discovery", title: "Customer discovery", summary: "Turn a vague problem into requirements.", minutes: 25 },
      { id: "architecture", title: "Solution architecture", summary: "Choose the pieces and how they connect.", minutes: 35 },
      { id: "integration", title: "Enterprise integration", summary: "Work with real data, APIs and limits.", minutes: 30 },
      { id: "deployment", title: "Production deployment", summary: "Ship safely with rollback in mind.", minutes: 30 },
      { id: "handover", title: "Handover and support", summary: "Leave something the team can run.", minutes: 20 },
    ],
  },
];

export const DEFAULT_SETTINGS = {
  announcementBanner: "",
  leaderboardLimit: 50,
  practiceIntro: "Tick each problem once you have built it.",
  showLeaderboard: true,
};

const asText = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");

const cleanProblems = (list) => (Array.isArray(list) ? list : [])
  .map((item) => ({
    id: asText(item?.id, 60),
    title: asText(item?.title, 160),
    path: asText(item?.path, 80),
  }))
  .filter((item) => item.id && item.title)
  .slice(0, 20);

const cleanLessons = (list) => (Array.isArray(list) ? list : [])
  .map((item) => ({
    id: asText(item?.id, 60),
    title: asText(item?.title, 160),
    summary: asText(item?.summary, 300),
    minutes: Number.isFinite(item?.minutes) ? Math.min(Math.max(Math.round(item.minutes), 1), 600) : null,
  }))
  .filter((item) => item.id && item.title)
  .slice(0, 40);

const cleanGames = (list) => (Array.isArray(list) ? list : [])
  .map((item) => ({
    id: asText(item?.id, 60),
    title: asText(item?.title, 160),
    description: asText(item?.description, 300),
    link: asText(item?.link, 300),
    cta: asText(item?.cta, 60) || "Open",
  }))
  .filter((item) => item.title)
  .slice(0, 12);

export const createContent = (app) => {
  const db = getFirestore(app, FIRESTORE_DATABASE);

  return {
    // The practice list from Firestore, or the built-in list.
    async practiceProblems() {
      try {
        const snap = await getDoc(doc(db, "content", "practice"));
        const problems = snap.exists() ? cleanProblems(snap.data().problems) : [];
        return problems.length ? problems : PRACTICE_PROBLEMS;
      } catch {
        return PRACTICE_PROBLEMS;
      }
    },

    // Courses from Firestore, or the built-in courses.
    async courses() {
      try {
        const snap = await getDocs(query(collection(db, "courses"), orderBy("order", "asc"), limit(30)));
        const courses = snap.docs
          .map((entry) => {
            const data = entry.data();
            return {
              id: entry.id,
              title: asText(data.title, 160),
              summary: asText(data.summary, 400),
              path: asText(data.path, 80),
              order: Number.isFinite(data.order) ? data.order : 99,
              lessons: cleanLessons(data.lessons),
            };
          })
          .filter((course) => course.title && course.lessons.length);
        return courses.length ? courses : DEFAULT_COURSES;
      } catch {
        return DEFAULT_COURSES;
      }
    },

    async games() {
      try {
        const snap = await getDoc(doc(db, "content", "games"));
        const games = snap.exists() ? cleanGames(snap.data().games) : [];
        return games.length ? games : DEFAULT_GAMES;
      } catch {
        return DEFAULT_GAMES;
      }
    },

    // Notices for every signed-in user, newest first.
    async announcements({ count = 5 } = {}) {
      try {
        const snap = await getDocs(query(collection(db, "announcements"), orderBy("at", "desc"), limit(count)));
        return snap.docs.map((entry) => {
          const data = entry.data();
          return {
            id: entry.id,
            title: asText(data.title, 120) || "Vins Code",
            body: asText(data.body, 500),
            link: asText(data.link, 500),
            at: data.at?.toDate?.() || null,
          };
        });
      } catch {
        return [];
      }
    },

    // Small settings from Remote Config, with the defaults above.
    async settings() {
      try {
        const remoteConfig = getRemoteConfig(app);
        remoteConfig.settings.minimumFetchIntervalMillis = 10 * 60 * 1000;
        remoteConfig.defaultConfig = {
          announcementBanner: DEFAULT_SETTINGS.announcementBanner,
          leaderboardLimit: DEFAULT_SETTINGS.leaderboardLimit,
          practiceIntro: DEFAULT_SETTINGS.practiceIntro,
          showLeaderboard: DEFAULT_SETTINGS.showLeaderboard,
        };
        await fetchAndActivate(remoteConfig);
        const number = (key) => {
          const value = getValue(remoteConfig, key).asNumber();
          return Number.isFinite(value) && value > 0 ? value : DEFAULT_SETTINGS[key];
        };
        return {
          announcementBanner: asText(getValue(remoteConfig, "announcementBanner").asString(), 300),
          leaderboardLimit: Math.min(number("leaderboardLimit"), 100),
          practiceIntro: asText(getValue(remoteConfig, "practiceIntro").asString(), 200) || DEFAULT_SETTINGS.practiceIntro,
          showLeaderboard: getValue(remoteConfig, "showLeaderboard").asBoolean(),
        };
      } catch {
        return { ...DEFAULT_SETTINGS };
      }
    },
  };
};
