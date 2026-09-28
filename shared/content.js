// Content fetched from Firebase, so it can be changed without editing the site.
//   Firestore content/practice      → the practice problem list. Needs two fields:
//                                     problems: [{ id, title, path }, …]
//                                     ids:      ["id1", "id2", …]  (the same ids; the
//                                               security rules check saved progress against this)
//   Firestore content/games         → the games list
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
            title: asText(data.title, 120) || "CodeInit",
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
