// ---------- Floating particles joined by thin lines (site-wide background) ----------
(function () {
  const canvas = document.createElement("canvas");
  canvas.id = "particles";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const small = matchMedia("(max-width: 700px)");
  const LINK = 130;
  let w = 0, h = 0, dpr = 1, dots = [], raf = 0, rgb = "198,245,107";

  function readColor() {
    const c = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    const m = /^#([0-9a-f]{6})$/i.exec(c);
    if (m) rgb = [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16)).join(",");
  }

  function build() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(small.matches ? 32 : 75, Math.round(w * h / 18000));
    dots = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
    }));
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const d of dots) {
      d.x += d.vx; d.y += d.vy;
      if (d.x < 0 || d.x > w) d.vx *= -1;
      if (d.y < 0 || d.y > h) d.vy *= -1;
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < dots.length; i++) {
      const a = dots[i];
      for (let j = i + 1; j < dots.length; j++) {
        const b = dots[j], dx = a.x - b.x, dy = a.y - b.y, dist = Math.hypot(dx, dy);
        if (dist < LINK) {
          ctx.strokeStyle = "rgba(" + rgb + "," + (0.22 * (1 - dist / LINK)).toFixed(3) + ")";
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    ctx.fillStyle = "rgba(" + rgb + ",0.5)";
    for (const d of dots) { ctx.beginPath(); ctx.arc(d.x, d.y, 1.5, 0, 6.2832); ctx.fill(); }
  }

  function loop() { draw(); raf = requestAnimationFrame(loop); }
  function start() { cancelAnimationFrame(raf); if (!reduce.matches && !document.hidden) loop(); else draw(); }

  readColor(); build(); start();
  let t;
  addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { build(); start(); }, 200); });
  document.addEventListener("visibilitychange", start);
  reduce.addEventListener("change", start);
  new MutationObserver(() => { readColor(); if (reduce.matches) draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
