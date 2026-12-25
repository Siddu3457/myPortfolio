// Admin page. Talks to Supabase over plain fetch. The key below is the PUBLISHABLE key:
// everything that changes data is checked by row level security on the server, which
// only lets the signed-in owner write. No password or secret key is stored in this file.
(function () {
  const BASE = "https://phzxyzylvefrdycdhavo.supabase.co";
  const KEY = "sb_publishable_h5OsFasspScahY5VMnh-9A_Gp3gwAxW";
  const $ = (id) => document.getElementById(id);

  // Refuse to run inside someone else's page (clickjacking).
  if (window.top !== window.self) { document.body.textContent = ""; return; }

  // ---------- session ----------
  let session = null;
  try { session = JSON.parse(sessionStorage.getItem("sb-session")); } catch (e) {}
  function saveSession(s) {
    session = s ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: Date.now() + (s.expires_in - 60) * 1000, email: s.user && s.user.email } : null;
    if (session) sessionStorage.setItem("sb-session", JSON.stringify(session)); else sessionStorage.removeItem("sb-session");
  }
  async function token() {
    if (!session) throw new Error("Not signed in");
    if (Date.now() > session.expires_at) {
      const r = await fetch(BASE + "/auth/v1/token?grant_type=refresh_token", {
        method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      });
      if (!r.ok) { saveSession(null); location.reload(); throw new Error("Session expired"); }
      const s = await r.json(); s.user = s.user || { email: session.email }; saveSession(s);
    }
    return session.access_token;
  }
  async function api(path, opts = {}) {
    const t = await token();
    const r = await fetch(BASE + path, {
      ...opts,
      headers: { apikey: KEY, Authorization: "Bearer " + t, "Content-Type": "application/json", ...(opts.headers || {}) },
    });
    if (!r.ok) {
      let m = r.status + "";
      try { const j = await r.json(); m = j.message || j.msg || j.error || m; } catch (e) {}
      throw new Error(m);
    }
    const text = await r.text();
    return text ? JSON.parse(text) : null;
  }

  function say(text, kind, target) {
    const m = $(target || "msg"); m.textContent = text || ""; m.className = "msg" + (kind ? " " + kind : "");
  }

  // ---------- helpers ----------
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === "class") e.className = attrs[k]; else if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
    }
    kids.flat().forEach((k) => e.append(k));
    return e;
  }
  const slug = (n) => n.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "") || "file";

  async function upload(file, folder) {
    const path = folder + "/" + Date.now() + "-" + slug(file.name);
    const t = await token();
    const r = await fetch(BASE + "/storage/v1/object/portfolio/" + path, {
      method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + t, "Content-Type": file.type, "x-upsert": "false" }, body: file,
    });
    if (!r.ok) { let m = "Upload failed"; try { m = (await r.json()).message || m; } catch (e) {} throw new Error(m); }
    return BASE + "/storage/v1/object/public/portfolio/" + path;
  }

  // ---------- profile text ----------
  const PROFILE = [
    ["photo_url", "Hero photo (transparent cut-out works best)", "image"],
    ["resume_url", "Resume (PDF)", "pdf"],
    ["hero_pill", "Hero badge", "input"],
    ["hero_hello", "Hero greeting (e.g. Hello, I'm)", "input"],
    ["hero_name", "Hero name", "input"],
    ["hero_tagline", "Hero tagline (put *stars* around highlighted words)", "input"],
    ["hero_lead", "Hero intro", "textarea"],
    ["about_1", "About, paragraph 1", "textarea"],
    ["about_2", "About, paragraph 2", "textarea"],
    ["fact_1_label", "About fact 1: label", "input"], ["fact_1_value", "About fact 1: value", "input"],
    ["fact_2_label", "About fact 2: label", "input"], ["fact_2_value", "About fact 2: value", "input"],
    ["fact_3_label", "About fact 3: label", "input"], ["fact_3_value", "About fact 3: value", "input"],
    ["fact_4_label", "About fact 4: label", "input"], ["fact_4_value", "About fact 4: value", "input"],
    ["contact_intro", "Contact section intro", "textarea"],
    ["footer_text", "Footer text", "input"],
    ["contact_email", "Contact email", "input"],
    ["github_url", "GitHub link", "input"],
    ["linkedin_url", "LinkedIn link", "input"],
    ["leetcode_url", "LeetCode link", "input"],
  ];
  async function profileTab(panel) {
    const rows = await api("/rest/v1/site_content?select=key,value");
    const cur = {}; rows.forEach((r) => (cur[r.key] = r.value));
    const form = h("form", { class: "card" });
    form.append(h("p", { class: "hint" }, "Leave a box empty to keep the text that is already written in the site's HTML."));
    PROFILE.forEach(([k, label, kind]) => {
      form.append(h("label", { for: "p-" + k }, label));
      const f = h(kind === "textarea" ? "textarea" : "input", { id: "p-" + k, name: k });
      f.value = cur[k] || "";
      form.append(f);
      if (kind === "image" || kind === "pdf") {
        const picker = h("input", { type: "file", accept: kind === "pdf" ? "application/pdf" : "image/jpeg,image/png,image/webp" });
        const status = h("span");
        picker.addEventListener("change", async () => {
          if (!picker.files[0]) return;
          if (picker.files[0].size > 5 * 1024 * 1024) { status.textContent = "Max 5 MB."; return; }
          status.textContent = "Uploading..."; picker.disabled = true;
          try { f.value = await upload(picker.files[0], "profile"); status.textContent = "Uploaded. Press Save profile to use it."; }
          catch (e) { status.textContent = e.message; }
          picker.disabled = false;
        });
        form.append(h("div", { class: "upl" }, "Upload:", picker, status));
      }
    });
    const save = h("button", { class: "btn", type: "submit" }, "Save profile");
    form.append(save);
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); save.disabled = true;
      try {
        const body = PROFILE.map(([k]) => ({ key: k, value: form.elements[k].value.trim(), updated_at: new Date().toISOString() }));
        await api("/rest/v1/site_content?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(body) });
        say("Saved. The public site shows it on the next page load.", "good");
      } catch (err) { say("Could not save: " + err.message, "bad"); }
      save.disabled = false;
    });
    panel.append(form);
  }

  // ---------- list editors (projects, events) ----------
  const TABLES = {
    skills: {
      title: "Skills", folder: "skills", label: (r) => r.name, sub: (r) => r.group_name + (r.published ? "" : " \u00b7 hidden"),
      fields: [
        ["name", "Skill (must match a project tag to be clickable)", "text", true], ["group_name", "Group (e.g. Languages, Frontend)", "text", true],
        ["sort_order", "Order (smaller shows first; groups follow their first skill)", "number"], ["published", "Show on the site", "bool"],
      ],
      blank: { group_name: "Languages", sort_order: 100, published: true },
    },
    projects: {
      title: "Projects", folder: "projects", label: (r) => r.title, sub: (r) => r.category + " \u00b7 " + (r.published ? "published" : "hidden"),
      fields: [
        ["title", "Title", "text", true], ["category", "Category", "select:web,ai"],
        ["description", "Description", "textarea", true, "full"], ["proof", "Proof line (optional)", "text", false, "full"],
        ["tags", "Tags (comma separated)", "tags", false, "full"],
        ["image_url", "Preview image", "image", false, "full"],
        ["live_url", "Live link", "text"], ["github_url", "GitHub link", "text"], ["story_url", "Story page (e.g. story-briefready.html)", "text"],
        ["sort_order", "Order (smaller shows first)", "number"], ["published", "Show on the site", "bool"],
      ],
      blank: { category: "web", tags: [], sort_order: 10, published: true },
    },
    events: {
      title: "Hackathons & certificates", folder: "events", label: (r) => r.title, sub: (r) => r.kind + " \u00b7 " + r.date_label + (r.published ? "" : " \u00b7 hidden"),
      fields: [
        ["title", "Title", "text", true], ["kind", "Type", "select:hackathon,certificate"],
        ["date_label", "Date (as shown, e.g. 17-20 DEC 2026)", "text", true], ["org", "Organiser / team", "text"],
        ["description", "Description", "textarea", true, "full"], ["tags", "Tags (comma separated)", "tags", false, "full"],
        ["image_url", "Certificate / card image (shown on the card)", "image", false, "full"],
        ["large_image_url", "Large image for the pop-up (optional, can be the same)", "image", false, "full"],
        ["link_url", "Link (certificate PDF, project...)", "file", false, "full"], ["link_label", "Button text", "text"],
        ["sort_order", "Order (smaller shows first)", "number"], ["published", "Show on the site", "bool"],
      ],
      blank: { kind: "certificate", tags: [], sort_order: 10, link_label: "View certificate", published: true },
    },
  };

  async function listTab(panel, name) {
    const cfg = TABLES[name];
    const rows = await api("/rest/v1/" + name + "?select=*&order=sort_order.asc,created_at.asc");
    const list = h("div", { class: "card" });
    const editor = h("div");
    panel.append(h("button", { class: "btn", type: "button", onclick: () => edit(cfg.blank, null) }, "+ Add new"), list, editor);
    if (!rows.length) list.append(h("p", { class: "muted" }, "Nothing here yet."));
    rows.forEach((r) => list.append(h("div", { class: "row" },
      h("div", null, h("b", null, cfg.label(r)), h("small", null, cfg.sub(r))),
      h("div", { class: "acts" },
        h("button", { class: "btn ghost", type: "button", onclick: () => edit(r, r.id) }, "Edit"),
        h("button", { class: "btn danger", type: "button", onclick: () => del(r) }, "Delete")))));

    async function del(r) {
      if (!confirm('Delete "' + cfg.label(r) + '"? This cannot be undone.')) return;
      try { await api("/rest/v1/" + name + "?id=eq." + encodeURIComponent(r.id), { method: "DELETE", headers: { Prefer: "return=minimal" } }); say("Deleted.", "good"); show(name); }
      catch (e) { say("Could not delete: " + e.message, "bad"); }
    }

    function edit(row, id) {
      editor.replaceChildren();
      const form = h("form", { class: "card grid" });
      form.append(h("h2", { class: "full" }, id ? "Edit" : "Add new"));
      cfg.fields.forEach(([k, label, type, req, span]) => {
        const wrap = h("div", { class: span || "" });
        const val = row[k] == null ? "" : row[k];
        if (type === "bool") {
          wrap.append(h("label", { class: "chk" }, h("input", { type: "checkbox", name: k, checked: val ? "" : false }), label));
        } else {
          wrap.append(h("label", { for: "f-" + k }, label));
          let f;
          if (type === "textarea") { f = h("textarea", { id: "f-" + k, name: k, required: req ? "" : false }); f.value = val; }
          else if (type.startsWith("select:")) { f = h("select", { id: "f-" + k, name: k }, type.slice(7).split(",").map((o) => h("option", { value: o }, o))); f.value = val; }
          else if (type === "tags") { f = h("input", { id: "f-" + k, name: k }); f.value = (val || []).join(", "); }
          else if (type === "number") { f = h("input", { id: "f-" + k, name: k, type: "number" }); f.value = val; }
          else { f = h("input", { id: "f-" + k, name: k, required: req ? "" : false }); f.value = val; }
          wrap.append(f);
          if (type === "image" || type === "file") {
            const picker = h("input", { type: "file", accept: type === "image" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf" });
            const status = h("span");
            picker.addEventListener("change", async () => {
              if (!picker.files[0]) return;
              if (picker.files[0].size > 5 * 1024 * 1024) { status.textContent = "Max 5 MB."; return; }
              status.textContent = "Uploading..."; picker.disabled = true;
              try { f.value = await upload(picker.files[0], cfg.folder); status.textContent = "Uploaded."; f.dispatchEvent(new Event("input")); }
              catch (e) { status.textContent = e.message; }
              picker.disabled = false;
            });
            wrap.append(h("div", { class: "upl" }, "Or upload:", picker, status));
            if (type === "image") {
              const t = h("img", { class: "thumb", alt: "", hidden: "" });
              const sync = () => { const v = f.value.trim(); if (v) { t.src = /^https?:/.test(v) ? v : "../" + v; t.hidden = false; } else t.hidden = true; };
              f.addEventListener("input", sync); sync(); wrap.append(t);
            }
          }
        }
        form.append(wrap);
      });
      const save = h("button", { class: "btn full", type: "submit" }, "Save");
      form.append(h("div", { class: "full" }, save, " ", h("button", { class: "btn ghost", type: "button", onclick: () => editor.replaceChildren() }, "Cancel")));
      form.addEventListener("submit", async (e) => {
        e.preventDefault(); save.disabled = true;
        const body = {};
        cfg.fields.forEach(([k, , type]) => {
          const f = form.elements[k];
          if (type === "bool") body[k] = f.checked;
          else if (type === "tags") body[k] = f.value.split(",").map((s) => s.trim()).filter(Boolean);
          else if (type === "number") body[k] = parseInt(f.value, 10) || 0;
          else { const v = f.value.trim(); body[k] = v === "" && !["title", "description", "date_label", "name", "group_name"].includes(k) && !["link_label"].includes(k) ? null : v; }
        });
        try {
          if (id) await api("/rest/v1/" + name + "?id=eq." + encodeURIComponent(id), { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(body) });
          else await api("/rest/v1/" + name, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(body) });
          say("Saved. The public site shows it on the next page load.", "good"); show(name);
        } catch (err) { say("Could not save: " + err.message, "bad"); save.disabled = false; }
      });
      editor.append(form);
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // ---------- tabs ----------
  async function show(tab) {
    document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
    const panel = $("panel"); panel.replaceChildren();
    try { if (tab === "profile") await profileTab(panel); else await listTab(panel, tab); }
    catch (e) { say("Could not load: " + e.message, "bad"); }
  }

  async function start() {
    $("login").hidden = true;
    let ok = false;
    try { ok = (await api("/rest/v1/rpc/is_admin", { method: "POST", body: "{}" })) === true; } catch (e) { saveSession(null); }
    if (!ok) { if (session) { saveSession(null); } $("login").hidden = false; say("This account is not an admin.", "bad", "login-msg"); return; }
    $("app").hidden = false; $("who").hidden = false; $("who-email").textContent = session.email || "";
    show("profile");
  }

  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault(); say("Signing in...", "", "login-msg");
    try {
      const r = await fetch(BASE + "/auth/v1/token?grant_type=password", {
        method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email: $("email").value.trim(), password: $("password").value }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error_description || j.msg || "Wrong email or password");
      $("password").value = ""; saveSession(j); say("", "", "login-msg"); start();
    } catch (err) { say(err.message, "bad", "login-msg"); }
  });
  // Log out ends the session on the server too, so a copied token stops working.
  $("logout").addEventListener("click", async () => {
    try { if (session) await fetch(BASE + "/auth/v1/logout?scope=global", { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + session.access_token } }); } catch (e) {}
    saveSession(null); location.reload();
  });
  // Sign out automatically after 30 minutes without activity.
  let idle; const bump = () => { clearTimeout(idle); idle = setTimeout(() => { if (session) $("logout").click(); }, 30 * 60 * 1000); };
  ["click", "keydown", "input"].forEach((ev) => document.addEventListener(ev, bump)); bump();
  $("tabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (b) { say(""); show(b.dataset.tab); } });

  if (session) start();
})();
