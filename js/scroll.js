// ---------- Reading progress, current section, back to top ----------
(function () {
  const bar = document.createElement("div");
  bar.className = "progress";
  bar.setAttribute("aria-hidden", "true");

  const top = document.createElement("button");
  top.type = "button";
  top.className = "icon-btn to-top";
  top.setAttribute("aria-label", "Back to top");
  top.textContent = "\u2191";
  top.addEventListener("click", () => {
    window.scrollTo({ top: 0 }); // the CSS decides whether this glides
    document.getElementById("main").focus({ preventScroll: true });
  });
  document.body.append(bar, top);

  const links = [...document.querySelectorAll('#main-nav a[href^="#"]')];
  const sections = links.map((link) => document.querySelector(link.getAttribute("href")));
  let waiting = false;

  function update() {
    waiting = false;
    const room = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.scale = (room > 0 ? Math.min(1, window.scrollY / room) : 0) + " 1";
    top.classList.toggle("show", window.scrollY > window.innerHeight * 0.8);

    // the current section is the last one whose top has passed a third of the screen
    let current = -1;
    sections.forEach((section, i) => {
      if (section && section.getBoundingClientRect().top <= window.innerHeight / 3) current = i;
    });
    if (room > 0 && window.scrollY >= room - 2) current = sections.length - 1;
    links.forEach((link, i) => {
      if (i === current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }

  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", ask);
  update();

  // a soft light follows the mouse across project and hackathon cards
  if (window.matchMedia("(hover: hover)").matches) {
    document.querySelectorAll(".project, .event").forEach((card) => {
      card.classList.add("spot");
      card.addEventListener("pointermove", (event) => {
        const box = card.getBoundingClientRect();
        card.style.setProperty("--x", event.clientX - box.left + "px");
        card.style.setProperty("--y", event.clientY - box.top + "px");
      });
    });
  }
})();
