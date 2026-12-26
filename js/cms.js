// ---------- Content from Supabase ----------
// The page already contains the full content as plain HTML. This script asks Supabase for
// the latest version (edited in /admin/) and swaps it in. If Supabase is slow, paused or
// offline, nothing happens and the HTML below stays as it is.
// The key below is a PUBLISHABLE key: it can only read, because of row level security.
(function () {
  const URL_BASE = "https://phzxyzylvefrdycdhavo.supabase.co";
  const KEY = "sb_publishable_h5OsFasspScahY5VMnh-9A_Gp3gwAxW";

  window.SITE_SB = { url: URL_BASE, key: KEY }; // used by contact.js and resume.js

  async function get(table, query) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(URL_BASE + "/rest/v1/" + table + "?" + query, {
        headers: { apikey: KEY },
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data) ? data : null;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  // only http(s) links or relative paths from the database are used
  function safe(url) {
    if (!url) return "";
    try {
      const u = new URL(url, location.href);
      return u.protocol === "https:" || u.protocol === "http:" ? url : "";
    } catch (e) { return ""; }
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(cls, href, text, external) {
    const a = el("a", cls, text);
    a.href = href;
    if (external) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }
  function tagList(tags) {
    const ul = el("ul", "tags");
    (tags || []).forEach((t) => ul.appendChild(el("li", null, t)));
    return ul;
  }

  function projectCard(p) {
    const card = el("article", "project");
    card.dataset.category = p.category === "ai" ? "ai" : "web";
    const live = safe(p.live_url), img = safe(p.image_url);
    if (img) {
      const thumb = live ? link("project-thumb", live, "", true) : el("span", "project-thumb");
      const i = el("img");
      i.src = img; i.alt = "Preview of " + p.title; i.loading = "lazy";
      thumb.appendChild(i);
      card.appendChild(thumb);
    }
    const body = el("div", "project-body");
    body.appendChild(el("h3", null, p.title));
    body.appendChild(el("p", null, p.description));
    if (p.proof) body.appendChild(el("p", "proof", p.proof));
    body.appendChild(tagList(p.tags));
    const links = el("div", "project-links");
    if (live) links.appendChild(link(null, live, "Live \u2197", true));
    if (safe(p.github_url)) links.appendChild(link(null, p.github_url, "GitHub \u2197", true));
    if (safe(p.story_url)) links.appendChild(link(null, p.story_url, "Story \u2192", false));
    body.appendChild(links);
    card.appendChild(body);
    return card;
  }

  function eventCard(ev) {
    const card = el("article", "event");
    const img = safe(ev.image_url), target = safe(ev.link_url);
    if (img) {
      const a = link("event-image", target || img, "", true);
      if (safe(ev.large_image_url)) a.dataset.large = ev.large_image_url;
      const i = el("img");
      i.src = img; i.alt = ev.title + (ev.kind === "certificate" ? " certificate" : ""); i.loading = "lazy";
      a.appendChild(i);
      card.appendChild(a);
    }
    card.appendChild(el("span", "event-date", ev.date_label));
    card.appendChild(el("h3", null, ev.title));
    if (ev.org) card.appendChild(el("p", "event-org", ev.org));
    card.appendChild(el("p", null, ev.description));
    card.appendChild(tagList(ev.tags));
    if (target) card.appendChild(link("btn btn-lime event-link", target, (ev.link_label || "View") + " \u2197", true));
    return card;
  }

  function skillGroups(rows) {
    // groups appear in the order of their first skill
    const groups = new Map();
    rows.forEach((r) => {
      if (!groups.has(r.group_name)) groups.set(r.group_name, []);
      groups.get(r.group_name).push(r.name);
    });
    return [...groups].map(([name, skills]) => {
      const g = el("div", "skill-group");
      g.appendChild(el("h3", null, name));
      const chips = el("div", "skill-chips");
      skills.forEach((n) => { const b = el("button", "skill", n); b.type = "button"; chips.appendChild(b); });
      g.appendChild(chips);
      const used = el("div", "skill-used");
      used.setAttribute("aria-live", "polite");
      g.appendChild(used);
      return g;
    });
  }

  function replaceChildren(parent, nodes) {
    if (!parent) return;
    parent.replaceChildren(...nodes);
  }

  function setText(selector, value) {
    const node = document.querySelector(selector);
    if (node && value) node.textContent = value;
  }

  function applyContent(rows) {
    const c = {};
    rows.forEach((r) => { c[r.key] = r.value; });

    const pill = document.querySelector(".hero .pill");
    if (pill && c.hero_pill) { [...pill.childNodes].forEach((n) => n.nodeType === 3 && n.remove()); pill.append(c.hero_pill); }
    const tag = document.querySelector(".hero .tagline");
    if (tag && c.hero_tagline) {
      // *words* in the tagline are shown highlighted
      const parts = c.hero_tagline.split("*");
      tag.replaceChildren(...parts.map((t, i) => (i % 2 ? el("em", null, t) : document.createTextNode(t))));
    }
    setText(".hero .lead", c.hero_lead);
    setText(".about-text p:nth-of-type(1)", c.about_1);
    setText(".about-text p:nth-of-type(2)", c.about_2);
    setText(".hero .hello", c.hero_hello);
    const name = document.querySelector(".hero .name");
    if (name && c.hero_name) name.replaceChildren(c.hero_name, el("span", null, "."));
    setText(".contact-info > p", c.contact_intro);
    setText(".footer > span", c.footer_text);
    // the four "facts" next to the About text
    document.querySelectorAll(".facts > div").forEach((row, i) => {
      const n = i + 1;
      if (c["fact_" + n + "_label"]) row.querySelector("dt").textContent = c["fact_" + n + "_label"];
      if (c["fact_" + n + "_value"]) row.querySelector("dd").textContent = c["fact_" + n + "_value"];
    });
    // photo and resume (uploaded in the admin page)
    const photo = document.querySelector(".hero .photo");
    if (photo && safe(c.photo_url)) photo.src = c.photo_url;
    // Resume buttons keep pointing to resume.html, which shows the resume built in the admin page (or the PDF).

    const mail = document.querySelector(".contact-info .mail");
    if (mail && /^[^\s@<>"]+@[^\s@<>"]+$/.test(c.contact_email || "")) {
      mail.href = "mailto:" + c.contact_email;
      mail.textContent = c.contact_email;
    }
    // menu words and section titles
    ["about", "projects", "skills", "activity", "hackathons", "contact"].forEach((id) => {
      const a = document.querySelector('#main-nav a[href="#' + id + '"]');
      if (a && c["nav_" + id]) a.textContent = c["nav_" + id];
    });
    ["projects", "skills", "activity", "hackathons"].forEach((id) => setText("#" + id + " .section-head h2", c["title_" + id]));

    // accounts used by the Code activity section (activity.js reads them on the next load)
    const okUser = (u) => /^[A-Za-z0-9_.-]{1,39}$/.test(u || "");
    const cfg = {
      github_user: okUser(c.github_user) ? c.github_user : "",
      leetcode_user: okUser(c.leetcode_user) ? c.leetcode_user : "",
      extra_repos: c.github_extra_repos ? c.github_extra_repos.split(",").map((x) => x.trim()).filter((x) => /^[\w.-]+\/[\w.-]+$/.test(x)) : [],
      repo_order: c.github_repo_order ? c.github_repo_order.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean) : [],
      hide_repos: c.github_hide_repos ? c.github_hide_repos.split(",").map((s) => s.trim()).filter(Boolean) : null,
    };
    try { localStorage.setItem("site_cfg", JSON.stringify(cfg)); } catch (e) {}
    const used = window.ACTIVITY_USERS;
    if (used && ((cfg.github_user && cfg.github_user !== used.github) || (cfg.leetcode_user && cfg.leetcode_user !== used.leetcode)) && !sessionStorage.getItem("cfg-reloaded")) {
      sessionStorage.setItem("cfg-reloaded", "1");
      location.reload();
    }

    const urls = { github: c.github_url, linkedin: c.linkedin_url, leetcode: c.leetcode_url };
    document.querySelectorAll(".hero-links a, .socials a").forEach((a) => {
      const name = a.textContent.trim().toLowerCase();
      for (const k in urls) if (name.startsWith(k) && safe(urls[k])) a.href = urls[k];
    });
    const lcLink = document.getElementById("lc-link");
    if (lcLink && safe(c.leetcode_url)) lcLink.href = c.leetcode_url;
    const ghLink = document.querySelector("#github-card .stat-link");
    if (ghLink && safe(c.github_url)) ghLink.href = c.github_url;
  }

  async function run() {
    const [content, projectRows, eventRows, skillRows] = await Promise.all([
      get("site_content", "select=key,value"),
      get("projects", "select=*&order=sort_order.asc,created_at.asc"),
      get("events", "select=*&order=sort_order.asc,created_at.asc"),
      get("skills", "select=*&order=sort_order.asc,created_at.asc"),
    ]);
    if (content) applyContent(content);
    if (projectRows) {
      replaceChildren(document.querySelector(".project-list"), projectRows.map(projectCard));
      window.refreshProjects && window.refreshProjects();
      window.refreshSkills && window.refreshSkills();
    }
    if (skillRows && skillRows.length) {
      replaceChildren(document.querySelector(".skill-groups"), skillGroups(skillRows));
      window.refreshSkills && window.refreshSkills();
    }
    if (eventRows) {
      replaceChildren(document.querySelector(".event-list"), eventRows.map(eventCard));
      window.refreshEvents && window.refreshEvents();
    }
  }

  if (document.readyState === "complete") run();
  else window.addEventListener("load", run);
})();
