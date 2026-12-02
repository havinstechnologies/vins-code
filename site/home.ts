(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const header = document.querySelector("#site-header");
  const progress = document.querySelector(".scroll-progress span");
  const navToggle = document.querySelector(".nav-toggle");
  const mobileMenu = document.querySelector("#mobile-menu");
  const pageMain = document.querySelector("main");
  const pageFooter = document.querySelector("footer");
  const pointerGlow = document.querySelector(".pointer-glow");
  const hero = document.querySelector(".hero");
  let scrollFrame = 0;

  const updateScrollState = () => {
    const scrollable = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    const ratio = Math.min(Math.max(window.scrollY / scrollable, 0), 1);
    if (progress) progress.style.transform = `scaleX(${ratio})`;
    if (header) header.dataset.scrolled = String(window.scrollY > 18);
    if (hero && !reducedMotion) {
      const heroProgress = Math.min(Math.max(window.scrollY / Math.max(window.innerHeight,1),0),1);
      hero.style.setProperty("--hero-scroll-visual", `${heroProgress * 48}px`);
      hero.style.setProperty("--hero-scroll-copy", `${heroProgress * 26}px`);
      hero.style.setProperty("--hero-scroll-opacity", String(1 - heroProgress * .34));
    }
    scrollFrame = 0;
  };

  window.addEventListener("scroll", () => {
    if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateScrollState);
  }, { passive: true });
  updateScrollState();

  const setMenu = (open, restoreFocus = true) => {
    if (!navToggle || !mobileMenu) return;
    mobileMenu.hidden = !open;
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    document.body.classList.toggle("menu-open", open);
    for (const region of [pageMain, pageFooter]) {
      if (!region) continue;
      if (open) region.setAttribute("inert", "");
      else region.removeAttribute("inert");
    }
    if (open) mobileMenu.querySelector("a")?.focus();
    else if (restoreFocus) navToggle.focus();
  };

  navToggle?.addEventListener("click", () => setMenu(mobileMenu?.hidden ?? true));
  mobileMenu?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setMenu(false, false)));
  window.addEventListener("resize", () => {
    if (window.innerWidth > 900 && mobileMenu && !mobileMenu.hidden) setMenu(false, false);
  }, { passive: true });

  const revealElements = [...document.querySelectorAll(".section-heading, .section-lead, .mission-grid > *, .metric-card, .pillar-card, .fde-panel, .stack-copy, .stack-item, .pipeline-step, .audience-card, .closing-panel, .architecture-heading > *, .architecture-panel")];
  revealElements.forEach((element, index) => {
    element.classList.add("reveal");
    element.style.setProperty("--reveal-order", String(index % 4));
  });
  document.documentElement.classList.add("js-ready");
  if (hero) {
    if (reducedMotion) hero.classList.add("is-ready");
    else window.requestAnimationFrame(() => window.requestAnimationFrame(() => hero.classList.add("is-ready")));
  }

  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealElements.forEach(element => element.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: .12, rootMargin: "0px 0px -7%" });
    revealElements.forEach(element => revealObserver.observe(element));
  }

  const counters = [...document.querySelectorAll("[data-count]")];
  const animateCounter = element => {
    const target = Number(element.dataset.count);
    const pad = element.dataset.pad === "true";
    const duration = 1050;
    const started = performance.now();
    const tick = now => {
      const progressValue = Math.min((now - started) / duration, 1);
      const eased = 1 - Math.pow(1 - progressValue, 3);
      const value = Math.round(target * eased);
      element.textContent = pad ? String(value).padStart(2, "0") : String(value);
      if (progressValue < 1) window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
  };

  if (!reducedMotion && "IntersectionObserver" in window) {
    const counterObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        animateCounter(entry.target);
        counterObserver.unobserve(entry.target);
      });
    }, { threshold: .55 });
    counters.forEach(counter => counterObserver.observe(counter));
  }

  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (finePointer && !reducedMotion) {
    let heroMotionFrame = 0;
    let heroPointerX = 0;
    let heroPointerY = 0;
    const updateHeroPointer = () => {
      if (!hero) return;
      hero.style.setProperty("--hero-shift-x", `${heroPointerX * 20}px`);
      hero.style.setProperty("--hero-shift-y", `${heroPointerY * 15}px`);
      hero.style.setProperty("--hero-field-x", `${heroPointerX * -9}px`);
      hero.style.setProperty("--hero-field-y", `${heroPointerY * -7}px`);
      hero.style.setProperty("--hero-tilt-x", `${heroPointerY * -6}deg`);
      hero.style.setProperty("--hero-tilt-y", `${heroPointerX * 8}deg`);
      heroMotionFrame = 0;
    };
    hero?.addEventListener("pointermove", event => {
      const rect = hero.getBoundingClientRect();
      heroPointerX = Math.min(Math.max((event.clientX - rect.left) / rect.width,-.5),1.5) - .5;
      heroPointerY = Math.min(Math.max((event.clientY - rect.top) / rect.height,-.5),1.5) - .5;
      if (!heroMotionFrame) heroMotionFrame = window.requestAnimationFrame(updateHeroPointer);
    }, { passive: true });
    hero?.addEventListener("pointerleave", () => {
      heroPointerX = 0;
      heroPointerY = 0;
      if (!heroMotionFrame) heroMotionFrame = window.requestAnimationFrame(updateHeroPointer);
    }, { passive: true });

    const spotlightCards = document.querySelectorAll(".mission-panel, .pillar-card, .stack-item, .audience-card, .closing-panel, .architecture-panel, .metric-card");
    spotlightCards.forEach(card => {
      card.classList.add("spotlight-card");
      card.addEventListener("pointermove", event => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
        card.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
      }, { passive: true });
    });

    let pointerFrame = 0;
    let pointerX = -500;
    let pointerY = -500;
    window.addEventListener("pointermove", event => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      pointerGlow?.classList.add("is-active");
      if (pointerFrame) return;
      pointerFrame = window.requestAnimationFrame(() => {
        if (pointerGlow) pointerGlow.style.transform = `translate3d(${pointerX - 180}px, ${pointerY - 180}px, 0)`;
        pointerFrame = 0;
      });
    }, { passive: true });
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && mobileMenu && !mobileMenu.hidden) {
      event.preventDefault();
      setMenu(false);
    }
  }, { capture: true });
})();
