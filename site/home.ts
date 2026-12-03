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

  // Hero roots: pointing at a service lights the root it grows on
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll<HTMLElement>(".root-node").forEach(node => {
      const rootGroup = document.querySelector(`.root[data-root="${node.dataset.root}"]`);
      node.addEventListener("pointerenter", () => rootGroup?.classList.add("is-lit"));
      node.addEventListener("pointerleave", () => rootGroup?.classList.remove("is-lit"));
    });
  }

  // Section links: the glass capsule (.nav-track-active) is clipped to one link. It follows the pointer and
  // keyboard focus, and otherwise rests on the section being read (hidden above Mission and after Our method).
  const navTrack = document.querySelector<HTMLElement>(".nav-track");
  const navGlass = navTrack?.querySelector<HTMLElement>(".nav-track-active");
  if (navTrack && navGlass) {
    const links = [...navTrack.querySelectorAll<HTMLAnchorElement>("a[href^='#']")];
    const sections = links.map(link => document.querySelector<HTMLElement>(link.hash));
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let current: HTMLAnchorElement | null = null;
    let pointed: HTMLAnchorElement | null = null;
    let scrollLock = 0;
    let spyFrame = 0;

    const place = (link: HTMLAnchorElement | null, instant = false) => {
      if (!link) { navGlass.dataset.shown = "false"; return; }
      const right = navTrack.clientWidth - link.offsetLeft - link.offsetWidth;
      const clip = `inset(0 ${right}px 0 ${link.offsetLeft}px round 999px)`;
      // Appearing (or after a resize) it starts where it is: only the fade runs, no slide from the last spot
      if (instant || navGlass.dataset.shown !== "true") {
        navGlass.style.transition = "none";
        navGlass.style.clipPath = clip;
        void navGlass.offsetWidth;
        navGlass.style.transition = "";
      } else {
        navGlass.style.clipPath = clip;
      }
      navGlass.dataset.shown = "true";
    };
    const rest = () => place(pointed || current);

    const setCurrent = (link: HTMLAnchorElement | null) => {
      if (link === current) return;
      current?.removeAttribute("aria-current");
      link?.setAttribute("aria-current", "location");
      current = link;
      if (!pointed) rest();
    };

    // The section whose top has passed 35% of the screen; none above the first or once the last has ended
    const spy = () => {
      spyFrame = 0;
      if (Date.now() < scrollLock) return;
      const line = window.innerHeight * 0.35;
      let index = -1;
      sections.forEach((section, i) => { if (section && section.getBoundingClientRect().top <= line) index = i; });
      const lastSection = sections[sections.length - 1];
      if (index === sections.length - 1 && lastSection && lastSection.getBoundingClientRect().bottom < line) index = -1;
      setCurrent(index >= 0 ? links[index] : null);
    };
    window.addEventListener("scroll", () => { if (!spyFrame) spyFrame = window.requestAnimationFrame(spy); }, { passive: true });
    // A clicked link takes the capsule straight there; the sections scrolled past on the way don't move it
    window.addEventListener("scrollend", () => { scrollLock = 0; spy(); });

    links.forEach(link => {
      if (finePointer) link.addEventListener("pointerenter", () => { pointed = link; place(link); });
      link.addEventListener("focus", () => { pointed = link; place(link); });
      link.addEventListener("blur", () => { pointed = null; rest(); });
      link.addEventListener("click", () => {
        scrollLock = Date.now() + 1200;
        setCurrent(link);
        window.setTimeout(spy, 1250);
      });
    });
    if (finePointer) navTrack.addEventListener("pointerleave", () => { pointed = null; rest(); });

    const replace = () => { const link = pointed || current; if (link) place(link, true); };
    window.addEventListener("resize", replace, { passive: true });
    document.fonts?.ready.then(replace);
    spy();
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && mobileMenu && !mobileMenu.hidden) {
      event.preventDefault();
      setMenu(false);
    }
  }, { capture: true });
})();
