// Opens Colab in one large reusable window (Google blocks embedding Colab in other sites).
(() => {
  const URL_COLAB = "https://colab.research.google.com/";
  const status = document.getElementById("colab-status");
  let win = null;
  const launch = () => {
    if (win && !win.closed) { win.focus(); return; }
    const w = screen.availWidth, h = screen.availHeight;
    win = window.open(URL_COLAB, "vinscode-colab", `popup=yes,width=${w},height=${h},left=0,top=0`);
    if (win) {
      try { win.opener = null; } catch {}
      status.textContent = "Colab is open in its own window.";
    } else {
      // Pop-up blocked: fall back to a normal new tab.
      window.open(URL_COLAB, "_blank", "noopener");
      status.textContent = "Your browser blocked the window, so Colab opened in a new tab.";
    }
  };
  document.querySelectorAll("[data-colab-launch]").forEach((b) => b.addEventListener("click", launch));
})();
