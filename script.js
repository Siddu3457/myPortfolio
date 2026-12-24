// Hero photo: if images/photo.png exists, show it in the frame.
const photoFrame = document.querySelector(".photo-frame");
const photo = document.querySelector(".photo");
function showPhoto() {
  photoFrame.classList.add("has-photo");
}
if (photo.complete && photo.naturalWidth > 0) {
  showPhoto();
} else {
  photo.addEventListener("load", showPhoto);
}

// Project filter tabs: show only the projects whose data-category matches the clicked tab.
const filterButtons = document.querySelectorAll(".filter");
const projects = document.querySelectorAll(".project");

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const wanted = button.dataset.filter;

    filterButtons.forEach((b) => b.classList.toggle("active", b === button));
    projects.forEach((project) => {
      project.hidden = wanted !== "all" && project.dataset.category !== wanted;
    });
  });
});

// Skills: each card shows which projects use the skill you pick, with links.
document.querySelectorAll(".skill-group").forEach((group) => {
  const buttons = group.querySelectorAll(".skill");
  const used = group.querySelector(".skill-used");

  function pick(button) {
    const skill = button.textContent.trim();
    buttons.forEach((b) => {
      b.classList.toggle("active", b === button);
      b.setAttribute("aria-pressed", b === button);
    });

    const matches = [...projects].filter((project) =>
      [...project.querySelectorAll(".tags li")].some((li) => li.textContent.trim().toLowerCase() === skill.toLowerCase())
    );

    used.innerHTML = "";
    const title = document.createElement("p");
    title.textContent = matches.length ? skill + " is used in" : "No project uses " + skill + " yet.";
    used.appendChild(title);
    matches.forEach((project) => {
      const link = document.createElement("a");
      const story = project.querySelector('a[href^="story-"]');
      link.href = story ? story.getAttribute("href") : "#projects";
      link.textContent = project.querySelector("h3").textContent + " \u2192";
      used.appendChild(link);
    });
  }

  buttons.forEach((button) => button.addEventListener("click", () => pick(button)));
  pick(buttons[0]); // show the first skill when the page opens
});

// ---------- Code activity: GitHub and LeetCode ----------
// Change these two names to your own accounts.
const GITHUB_USER = "Siddu3457";
const LEETCODE_USER = "_Sid_345";

// ---------- Activity heatmap (last 12 months, one block per month) ----------
// counts: { "YYYY-MM-DD": number }. Each month is its own block, with its
// short name on top and a small gap before the next month.
function drawHeatmap(el, counts) {
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const days = [];
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    days.push({ key, count: counts[key] || 0, month: d.getUTCMonth(), weekday: d.getUTCDay() });
  }
  const max = Math.max(1, ...days.map((day) => day.count));

  el.innerHTML = "";
  let total = 0;
  let grid = null;
  let cells = 0;
  let month = -1;
  const blocks = [];

  days.forEach((day) => {
    if (day.month !== month) {
      month = day.month;
      const block = document.createElement("div");
      block.className = "month";
      const label = document.createElement("span");
      label.textContent = names[month];
      grid = document.createElement("div");
      grid.className = "month-grid";
      block.append(label, grid);
      el.appendChild(block);
      // empty squares so the 1st lands on its weekday
      for (let i = 0; i < day.weekday; i++) {
        const pad = document.createElement("i");
        pad.className = "pad";
        grid.appendChild(pad);
      }
      cells = day.weekday;
      blocks.push({ block, weeks: 0 });
    }
    total += day.count;
    const cell = document.createElement("i");
    const level = day.count > 0 ? Math.min(4, Math.ceil((day.count / max) * 4)) : 0;
    cell.className = "l" + level;
    cell.title = day.count + " on " + day.key;
    grid.appendChild(cell);
    cells++;
    blocks[blocks.length - 1].weeks = Math.ceil(cells / 7);
  });

  // wider months (more weeks) get more room, so all squares stay the same size
  blocks.forEach(({ block, weeks }) => { block.style.flexGrow = weeks; });
  el.parentElement.scrollLeft = el.parentElement.scrollWidth; // show the newest months on small screens
  return total;
}

// GitHub: the public API needs no key (limit: 60 requests per hour per visitor).
async function loadGithub() {
  try {
    const user = await (await fetch("https://api.github.com/users/" + GITHUB_USER)).json();
    document.getElementById("gh-repos").textContent = user.public_repos;
    document.getElementById("gh-followers").textContent = user.followers;

    const repos = await (
      await fetch("https://api.github.com/users/" + GITHUB_USER + "/repos?sort=updated&per_page=4")
    ).json();
    const list = document.getElementById("gh-list");
    list.innerHTML = "";
    repos.forEach((repo) => {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = repo.html_url;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = repo.name;
      const meta = document.createElement("small");
      meta.textContent = repo.language || "";
      li.append(link, meta);
      list.appendChild(li);
    });
  } catch (error) {
    console.warn("GitHub stats could not be loaded", error);
  }
}

// The free LeetCode service limits how often you can ask it, so keep the last
// good answer in the browser. It is reused for an hour, and also shown if the
// service fails later.
async function cachedJson(url, isGood) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(url)); } catch (e) {}
  if (saved && Date.now() - saved.time < 60 * 60 * 1000) return saved.data;
  try {
    const data = await (await fetch(url)).json();
    if (!isGood(data)) throw new Error("unexpected answer");
    try { localStorage.setItem(url, JSON.stringify({ time: Date.now(), data })); } catch (e) {}
    return data;
  } catch (error) {
    if (saved) return saved.data;
    throw error;
  }
}

// The LeetCode circle fills up and the numbers count while it does. It plays
// when the circle scrolls into view, and again when the mouse enters it.
function showRing(data) {
  const ring = document.getElementById("lc-ring");
  const total = data.totalSolved || 1;
  let frame = 0;

  function draw(progress) {
    const easyEnd = (data.easySolved / total) * 360 * progress;
    const mediumEnd = easyEnd + (data.mediumSolved / total) * 360 * progress;
    const hardEnd = mediumEnd + (data.hardSolved / total) * 360 * progress;
    ring.style.background =
      "conic-gradient(var(--easy,var(--accent)) 0 " + easyEnd + "deg, var(--medium,#ffd166) " + easyEnd + "deg " + mediumEnd +
      "deg, var(--hard,#ff7a6b) " + mediumEnd + "deg " + hardEnd + "deg, rgba(var(--tint),.08) " + hardEnd + "deg)";
    document.getElementById("lc-total").textContent = Math.round(data.totalSolved * progress);
    document.getElementById("lc-easy").textContent = Math.round(data.easySolved * progress);
    document.getElementById("lc-medium").textContent = Math.round(data.mediumSolved * progress);
    document.getElementById("lc-hard").textContent = Math.round(data.hardSolved * progress);
  }

  function play() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return draw(1);
    cancelAnimationFrame(frame);
    let start;
    function step(time) {
      if (start === undefined) start = time;
      const t = Math.min(1, (time - start) / 1400);
      draw(1 - Math.pow(1 - t, 3)); // fast at first, then settles
      if (t < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  }

  ring.onmouseenter = play;
  if (!("IntersectionObserver" in window)) return draw(1);
  draw(0);
  const watcher = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    watcher.disconnect();
    play();
  }, { threshold: 0.6 });
  watcher.observe(ring);
}

// LeetCode has no official public API, so this uses a free community one.
// One request gives both the solved counts and the submission calendar.
async function loadLeetcode() {
  const note = document.getElementById("lc-note");
  if (!LEETCODE_USER) {
    note.textContent = "Set LEETCODE_USER in script.js to show your stats.";
    return;
  }
  document.getElementById("lc-link").href = "https://leetcode.com/u/" + LEETCODE_USER;
  try {
    const data = await cachedJson(
      "https://leetcode-api-faisalshohag.vercel.app/" + LEETCODE_USER,
      (d) => typeof d.totalSolved === "number" && Boolean(d.submissionCalendar)
    );
    showRing(data);

    const raw = typeof data.submissionCalendar === "string" ? JSON.parse(data.submissionCalendar) : data.submissionCalendar;
    const counts = {};
    Object.keys(raw).forEach((ts) => {
      counts[new Date(Number(ts) * 1000).toISOString().slice(0, 10)] = raw[ts];
    });
    document.getElementById("lc-total-sub").textContent = drawHeatmap(document.getElementById("lc-map"), counts);
  } catch (error) {
    note.textContent = "LeetCode is busy right now. Try again in a while.";
  }
}

// GitHub commit graph. The official calendar needs a login token, so this
// reads it through a free public service (github-contributions-api.jogruber.de).
async function loadGithubGraph() {
  const note = document.getElementById("gh-note");
  try {
    const data = await (
      await fetch("https://github-contributions-api.jogruber.de/v4/" + GITHUB_USER + "?y=last")
    ).json();
    const counts = {};
    data.contributions.forEach((c) => { counts[c.date] = c.count; });
    const total = drawHeatmap(document.getElementById("gh-map"), counts);
    document.getElementById("gh-total").textContent = total;
  } catch (error) {
    note.textContent = "Commit graph is unavailable right now.";
  }
}

// Show both graphs (empty) straight away, then fill them when the data arrives.
drawHeatmap(document.getElementById("gh-map"), {});
drawHeatmap(document.getElementById("lc-map"), {});

loadGithub();
loadLeetcode();
loadGithubGraph();

// ---------- Contact form ----------
// A static site has no server, so the form opens the visitor's email app with the
// message filled in. Set CONTACT_EMAIL to your own address.
const CONTACT_EMAIL = "kandulasiddhartha777@gmail.com";

document.getElementById("contact-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.getElementById("c-name").value;
  const email = document.getElementById("c-email").value;
  const message = document.getElementById("c-message").value;

  const subject = encodeURIComponent("Portfolio message from " + name);
  const body = encodeURIComponent(message + "\n\n" + name + " (" + email + ")");
  window.location.href = "mailto:" + CONTACT_EMAIL + "?subject=" + subject + "&body=" + body;
});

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

// ---------- Menu on small screens ----------
const navbar = document.querySelector(".navbar");
const menuToggle = document.getElementById("menu-toggle");
function setMenu(open) {
  navbar.classList.toggle("menu-open", open);
  menuToggle.setAttribute("aria-expanded", open);
}
menuToggle.addEventListener("click", () => setMenu(!navbar.classList.contains("menu-open")));
navbar.querySelectorAll("nav a").forEach((link) => link.addEventListener("click", () => setMenu(false)));
