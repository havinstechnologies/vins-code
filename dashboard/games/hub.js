// Games page: show the learner's best score on each game card (saved on their account, ../play-sync.js).
import { gameStats, gamePoints } from "../play-sync.js";

gameStats().then((all) => {
  for (const slot of document.querySelectorAll("[data-best-for]")) {
    const s = all.get(slot.dataset.bestFor);
    if (s) slot.innerHTML = `Best <b>${s.best}</b> · played ${s.plays}× · ${gamePoints(s.best)} pts`;
  }
}).catch((error) => console.error("[games] scores", error));
