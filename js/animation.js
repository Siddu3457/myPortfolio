// ---------- Slide in on scroll ----------
// Each box rises into place the first time it enters the screen.
(function () {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !("IntersectionObserver" in window)) return;

  const boxes = document.querySelectorAll(
    ".section-head, .about-text, .facts > div, .edu-row, .project, .skill-group, .event, .cert, .stat-card, .contact-info, .contact-form, .footer"
  );

  const watcher = new IntersectionObserver(
    (entries) => {
      let order = 0; // boxes that arrive together follow one another
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const box = entry.target;
        watcher.unobserve(box);
        box.style.animationDelay = order++ * 0.1 + "s";
        box.classList.remove("enter-wait");
        box.classList.add("entering");
        box.addEventListener("animationend", function done(event) {
          if (event.target !== box) return;
          box.classList.remove("entering");
          box.style.animationDelay = "";
          box.removeEventListener("animationend", done);
        });
      });
    },
    { rootMargin: "0px 0px -60px 0px" }
  );

  boxes.forEach((box) => {
    box.classList.add("enter-wait");
    watcher.observe(box);
  });
})();
