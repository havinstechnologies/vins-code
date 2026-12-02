// Adds a medal to the Total points rank pill for places 1, 2 and 3.
// dashboard.js writes "Rank #N of M" into #progress-rank; this only sets data-place, CSS draws the medal.
const rank = document.getElementById("progress-rank");
if (rank) {
  const update = () => {
    const place = Number(((rank.textContent || "").match(/#(\d+)/) || [])[1]);
    if (place >= 1 && place <= 3) rank.dataset.place = String(place);
    else delete rank.dataset.place;
  };
  new MutationObserver(update).observe(rank, { childList: true, characterData: true, subtree: true });
  update();
}
