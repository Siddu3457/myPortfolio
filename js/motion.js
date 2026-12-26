// ---------- Motion layer ----------
// Extra animations. Nothing here changes content; every effect is skipped
// when the visitor prefers reduced motion, and the pointer effects only run
// on devices that have a real mouse, so phones stay smooth.
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // 1. Hero name: split into letters that rise one by one (text stays readable to screen readers)
  const name = $(".name");
  if (name && !name.querySelector(".ch")) { // normally already split in the HTML, so there is no flash on reload
    const text = name.textContent;
    name.setAttribute("aria-label", text);
    name.textContent = "";
    [...text].forEach((c, i) => {
      const s = document.createElement("span");
      s.className = "ch" + (c === "." ? " dot" : "");
      s.style.setProperty("--i", i);
      s.setAttribute("aria-hidden", "true");
      s.textContent = c;
      name.append(s);
    });
    name.classList.add("split");
  }

  // 2. Scroll cue at the bottom of the hero
  const hero = $(".hero");
  let cue = null;
  if (hero) {
    cue = document.createElement("div");
    cue.className = "scroll-cue";
    cue.setAttribute("aria-hidden", "true");
    hero.append(cue);
  }

  // 3. Scroll-driven bits in one rAF-throttled handler
  const nav = $(".navbar");
  let lastY = window.scrollY, ticking = false;
  function onScroll() {
    ticking = false;
    const y = window.scrollY;
    if (hero && y < window.innerHeight * 1.2) hero.style.setProperty("--py", y);
    if (cue) cue.classList.toggle("gone", y > 80);
    if (nav) {
      const menuOpen = nav.classList.contains("menu-open");
      nav.classList.toggle("nav-solid", y > 40);
      nav.classList.toggle("nav-hide", y > 220 && y > lastY + 4 && !menuOpen);
      if (y < lastY - 4 || y <= 220) nav.classList.remove("nav-hide");
    }
    lastY = y;
  }
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  // 4. Things that react when they scroll into view
  if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add(e.target.matches(".tracker") ? "go" : "seen");
        if (e.target.matches(".tracker")) { const r = e.target.closest(".stat-card")?.querySelector(".lc-ring"); if (r) r.classList.add("spin"); }
        seen.unobserve(e.target);
      });
    }, { threshold: 0.25 });
    $$(".section-head, .tracker").forEach((el) => seen.observe(el));
  } else {
    $$(".section-head").forEach((el) => el.classList.add("seen"));
  }

  if (!fine) return; // everything below needs a mouse

  // 5. Soft light that follows the pointer
  const glow = document.createElement("div");
  glow.className = "cursor-glow";
  glow.setAttribute("aria-hidden", "true");
  document.body.prepend(glow);
  let gx = 0, gy = 0, gt = false;
  window.addEventListener("pointermove", (e) => {
    gx = e.clientX; gy = e.clientY;
    if (!gt) { gt = true; requestAnimationFrame(() => { gt = false; glow.style.setProperty("--mx", gx + "px"); glow.style.setProperty("--my", gy + "px"); glow.classList.add("on"); }); }
  }, { passive: true });
  document.addEventListener("pointerleave", () => glow.classList.remove("on"));

  // 6. 3D tilt on cards (not the project rows, they have their own hover)
  $$(".event, .skill-group, .facts > div").forEach((card) => {
    card.classList.add("tilt");
    card.addEventListener("pointermove", (e) => {
      const b = card.getBoundingClientRect();
      const px = (e.clientX - b.left) / b.width - 0.5;
      const py = (e.clientY - b.top) / b.height - 0.5;
      card.classList.remove("tilt-rest");
      card.style.setProperty("--ry", (px * 7).toFixed(2) + "deg");
      card.style.setProperty("--rx", (-py * 7).toFixed(2) + "deg");
    });
    card.addEventListener("pointerleave", () => {
      card.classList.add("tilt-rest");
      card.style.setProperty("--ry", "0deg");
      card.style.setProperty("--rx", "0deg");
    });
  });

  // 7. Magnetic buttons
  $$(".btn, .talk, .send").forEach((el) => {
    el.classList.add("magnet");
    el.addEventListener("pointermove", (e) => {
      const b = el.getBoundingClientRect();
      const dx = (e.clientX - (b.left + b.width / 2)) * 0.25;
      const dy = (e.clientY - (b.top + b.height / 2)) * 0.35;
      el.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
    });
    el.addEventListener("pointerleave", () => { el.style.transform = ""; });
  });
})();
