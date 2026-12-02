// Clicking anywhere on the Jupyter card opens the Jupyter page (links inside keep their own target).
document.querySelector("[data-lab-card]")?.addEventListener("click", (event) => {
  if (!event.target.closest("a")) window.location.href = document.querySelector("[data-lab-link]").href;
});
document.querySelector("[data-python-card]")?.addEventListener("click", (event) => {
  if (!event.target.closest("a")) window.location.href = document.querySelector("[data-python-link]").href;
});
document.querySelector("[data-genai-card]")?.addEventListener("click", (event) => {
  if (!event.target.closest("a")) window.location.href = document.querySelector("[data-genai-link]").href;
});
document.querySelector("[data-apis-card]")?.addEventListener("click", (event) => {
  if (!event.target.closest("a")) window.location.href = document.querySelector("[data-apis-link]").href;
});
document.querySelector("[data-visualizer-card]")?.addEventListener("click", (event) => {
  if (!event.target.closest("a")) window.location.href = document.querySelector("[data-visualizer-link]").href;
});
// Clicking anywhere on the Colab card opens the Google Colab page.
document.querySelector("[data-colab-card]")?.addEventListener("click", (event) => {
  if (!event.target.closest("a")) window.location.href = document.querySelector("[data-colab-link]").href;
});
