// ---------- Starfield background (preview): faint stars drifting slowly, with depth ----------
(function () {
  const canvas = document.createElement("canvas");
  canvas.id = "particles"; // same id as particles.js, so css/particles.css still applies
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const small = matchMedia("(max-width: 700px)");
  let w = 0, h = 0, dpr = 1, stars = [], raf = 0, rgb = "198,245,107", time = 0;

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
    const n = Math.min(small.matches ? 70 : 170, Math.round(w * h / 9000));
    stars = Array.from({ length: n }, () => {
      const z = Math.random();            // 0 = far, 1 = near
      return {
        x: Math.random() * w, y: Math.random() * h, z,
        r: 0.4 + z * 1.2,
        speed: 0.03 + z * 0.12,           // near stars drift faster (parallax)
        a: 0.25 + z * 0.45,
        tw: Math.random() * 6.28,
      };
    });
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    time += 0.015;
    const move = !reduce.matches;
    for (const s of stars) {
      if (move) {
        s.x -= s.speed; s.y += s.speed * 0.4;
        if (s.x < -2) s.x = w + 2;
        if (s.y > h + 2) s.y = -2;
      }
      const a = s.a * (move ? 0.8 + 0.2 * Math.sin(time + s.tw) : 1);
      ctx.fillStyle = "rgba(" + rgb + "," + a.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill();
    }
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
