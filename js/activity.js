// ---------- Code activity: GitHub and LeetCode ----------
// Change these two names to your own accounts.
// (The admin page can change them; the last values it saved are kept in site_cfg.)
let siteCfg = {};
try { siteCfg = JSON.parse(localStorage.getItem("site_cfg")) || {}; } catch (e) {}
const GITHUB_USER = siteCfg.github_user || "Siddu3457";
const LEETCODE_USER = siteCfg.leetcode_user || "_Sid_345";
const HIDDEN_REPOS = siteCfg.hide_repos || ["myPortfolio"];
const REPO_ORDER = siteCfg.repo_order || []; // order chosen in the admin page
const EXTRA_REPOS = siteCfg.extra_repos || []; // "owner/name" repos added by hand in the admin page
window.ACTIVITY_USERS = { github: GITHUB_USER, leetcode: LEETCODE_USER };

// ---------- Activity heatmap (last 12 months, one block per month) ----------
// counts: { "YYYY-MM-DD": number }. Each month is its own block, with its
// short name on top and a small gap before the next month.
function drawHeatmap(el, counts, word = "submission") {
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
    cell.title = day.count + " " + word + (day.count === 1 ? "" : "s") + " on " +
      day.key.slice(8).replace(/^0/, "") + " " + names[day.month] + " " + day.key.slice(0, 4);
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
// index.html already holds the repo cards, so they stay if GitHub is busy.
// "2026-12-24T10:00:00Z" becomes "24 Dec 2026"
function shortDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short" }).replace(/^/, new Date(iso).getDate() + " ") +
    " " + new Date(iso).getFullYear();
}

// Shows every public repo you own, plus public repos you contributed to
// (found through your commits and pull requests). Newest activity first.
function addRepoCard(list, repo) {
  const li = document.createElement("li");
  li.dataset.lang = repo.language || "";
  const link = document.createElement("a");
  link.href = repo.html_url;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = repo.name + " \u2197";
  const lang = document.createElement("small");
  lang.textContent = repo.language || "";
  const updated = document.createElement("small");
  updated.textContent = "Updated " + shortDate(repo.pushed_at);
  li.append(link, lang, updated);
  list.appendChild(li);
}

async function loadGithub() {
  try {
    const own = await cachedJson(
      "https://api.github.com/users/" + GITHUB_USER + "/repos?sort=pushed&per_page=100",
      (d) => Array.isArray(d) && d.length > 0
    );
    const all = new Map();
    own.forEach((r) => all.set(r.full_name.toLowerCase(), r));

    // repos you contributed to (not owned by you); optional, skipped if GitHub is busy
    try {
      const found = await cachedJson(
        "https://api.github.com/search/issues?q=author:" + GITHUB_USER + "+type:pr+is:public&per_page=100",
        (d) => Array.isArray(d.items)
      );
      const names = [...new Set(found.items.map((i) => i.repository_url.replace("https://api.github.com/repos/", "")))]
        .filter((n) => !all.has(n.toLowerCase()) && n.split("/")[0].toLowerCase() !== GITHUB_USER.toLowerCase())
        .slice(0, 20);
      const extra = await Promise.all(names.map((n) =>
        cachedJson("https://api.github.com/repos/" + n, (d) => Boolean(d.full_name)).catch(() => null)
      ));
      extra.filter(Boolean).forEach((r) => all.set(r.full_name.toLowerCase(), r));
    } catch (e) {
      console.warn("Contributed repos could not be loaded", e);
    }

    // repos added by hand in the admin page, plus repos found through commits
    try {
      const commits = await cachedJson(
        "https://api.github.com/search/commits?q=author:" + GITHUB_USER + "&per_page=100",
        (d) => Array.isArray(d.items)
      );
      commits.items.forEach((i) => {
        const n = i.repository && i.repository.full_name;
        if (n && !all.has(n.toLowerCase()) && n.split("/")[0].toLowerCase() !== GITHUB_USER.toLowerCase()) EXTRA_REPOS.push(n);
      });
    } catch (e) {}
    const more = await Promise.all([...new Set(EXTRA_REPOS)].filter((n) => !all.has(n.toLowerCase())).slice(0, 30).map((n) =>
      cachedJson("https://api.github.com/repos/" + n, (d) => Boolean(d.full_name)).catch(() => null)
    ));
    more.filter(Boolean).forEach((r) => all.set(r.full_name.toLowerCase(), r));

    const list = document.getElementById("gh-list");
    list.innerHTML = "";
    // leave out the repos hidden in the admin page
    [...all.values()]
      .filter((repo) => !HIDDEN_REPOS.includes(repo.name) && !HIDDEN_REPOS.includes(repo.full_name))
      .sort((x, y) => {
        const rank = (r) => {
          const own = r.full_name.split("/")[0].toLowerCase() === GITHUB_USER.toLowerCase();
          return REPO_ORDER.indexOf((own ? r.name : r.full_name).toLowerCase());
        };
        const rx = rank(x), ry = rank(y);
        if (rx >= 0 && ry >= 0) return rx - ry;
        if (rx >= 0) return -1;
        if (ry >= 0) return 1;
        return new Date(y.pushed_at) - new Date(x.pushed_at);
      })
      .forEach((repo) => addRepoCard(list, repo));
  } catch (error) {
    console.warn("GitHub repos could not be loaded", error);
  }
}

// Hovering the contributions box shows what they were. GitHub's public search
// counts these without a token. It is asked on the first hover only.
let breakdownAsked = false;
function loadBreakdown() {
  if (breakdownAsked) return;
  breakdownAsked = true;
  const now = new Date();
  // same start date as the graph: the 1st of the month, 11 months ago
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1)).toISOString().slice(0, 10);
  const search = "https://api.github.com/search/";
  const counts = {
    commits: "commits?q=author:" + GITHUB_USER + "+committer-date:>=" + since,
    prs: "issues?q=author:" + GITHUB_USER + "+type:pr+created:>=" + since,
    issues: "issues?q=author:" + GITHUB_USER + "+type:issue+created:>=" + since,
    reviews: "issues?q=reviewed-by:" + GITHUB_USER + "+-author:" + GITHUB_USER + "+type:pr+created:>=" + since,
  };
  const show = (name, value) => { document.getElementById("gh-" + name).textContent = value; };
  const failed = () => { breakdownAsked = false; }; // try again on the next hover

  Object.keys(counts).forEach((name) => {
    cachedJson(search + counts[name] + "&per_page=1", (d) => typeof d.total_count === "number")
      .then((d) => show(name, d.total_count))
      .catch(failed);
  });
  cachedJson("https://api.github.com/users/" + GITHUB_USER + "/repos?per_page=100", Array.isArray)
    .then((repos) => show("newrepos", repos.filter((r) => !r.fork && r.created_at >= since).length))
    .catch(failed);
}
document.getElementById("gh-summary").addEventListener("mouseenter", loadBreakdown);
document.getElementById("gh-summary").addEventListener("focus", loadBreakdown);

// The free LeetCode service limits how often you can ask it, so keep the last
// good answer in the browser. It is reused for an hour, and also shown if the
// service fails later.
// give up on a slow service after 8 seconds
const patience = () => (AbortSignal.timeout ? { signal: AbortSignal.timeout(8000) } : undefined);

async function cachedJson(url, isGood) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(url)); } catch (e) {}
  if (saved && Date.now() - saved.time < 60 * 60 * 1000) return saved.data;
  try {
    const data = await (await fetch(url, patience())).json();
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
    note.textContent = "Set LEETCODE_USER in js/activity.js to show your stats.";
    return;
  }
  document.getElementById("lc-link").href = "https://leetcode.com/u/" + LEETCODE_USER;
  try {
    const data = await cachedJson(
      "https://leetcode-api-faisalshohag.vercel.app/" + LEETCODE_USER,
      (d) => typeof d.totalSolved === "number" && Boolean(d.submissionCalendar)
    );
    showRing(data);
    note.textContent = "";

    const raw = typeof data.submissionCalendar === "string" ? JSON.parse(data.submissionCalendar) : data.submissionCalendar;
    const counts = {};
    Object.keys(raw).forEach((ts) => {
      counts[new Date(Number(ts) * 1000).toISOString().slice(0, 10)] = raw[ts];
    });
    document.getElementById("lc-total-sub").textContent = drawHeatmap(document.getElementById("lc-map"), counts);
  } catch (error) {
    note.textContent = "LeetCode did not answer. The profile link below still works.";
  }
}

// GitHub commit graph. The official calendar needs a login token, so this
// reads it through a free public service (github-contributions-api.jogruber.de).
async function loadGithubGraph() {
  const note = document.getElementById("gh-note");
  try {
    const data = await cachedJson(
      "https://github-contributions-api.jogruber.de/v4/" + GITHUB_USER + "?y=last",
      (d) => Array.isArray(d.contributions)
    );
    const counts = {};
    data.contributions.forEach((c) => { counts[c.date] = c.count; });
    const total = drawHeatmap(document.getElementById("gh-map"), counts, "contribution");
    document.getElementById("gh-total").textContent = total;
    note.textContent = "";
  } catch (error) {
    note.textContent = "GitHub did not answer. The profile link below still works.";
  }
}

// Show both graphs (empty) straight away, then fill them when the data arrives.
drawHeatmap(document.getElementById("gh-map"), {}, "contribution");
drawHeatmap(document.getElementById("lc-map"), {});

loadGithub();
loadLeetcode();
loadGithubGraph();
