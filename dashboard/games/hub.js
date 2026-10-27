// Games page: show this browser's best score on each game card.
import { loadStats } from "./arcade.js";

for (const slot of document.querySelectorAll("[data-best-for]")) {
  const { best, plays } = loadStats(slot.dataset.bestFor);
  if (plays) slot.innerHTML = `Best <b>${best}</b> · played ${plays}×`;
}
