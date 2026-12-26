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

  // ---------- undo ----------
  // Every save, delete, hide/show and reorder stores the opposite request here (kept until you close the tab).
  // The Undo button sends those requests back. With unsaved edits on screen it throws those away instead.
  let undoStack = [], currentTab = "profile";
  try { undoStack = JSON.parse(sessionStorage.getItem("sb-undo")) || []; } catch (e) {}
  const UPSERT = "resolution=merge-duplicates,return=minimal", MIN = "return=minimal";
  function syncUndo() {
    try { sessionStorage.setItem("sb-undo", JSON.stringify(undoStack)); } catch (e) {}
    const b = document.getElementById("undo"); if (!b) return;
    const last = undoStack[undoStack.length - 1];
    b.disabled = !dirty && !last;
    b.textContent = dirty ? "Undo unsaved edits" : "Undo";
    b.title = dirty ? "Throw away what you changed since the last save" : last ? "Undo: " + last.label : "Nothing to undo";
  }
  function record(label, ops) { undoStack.push({ label, ops }); if (undoStack.length > 20) undoStack.shift(); syncUndo(); }
  async function undo() {
    if (dirty) {
      if (!confirm("Throw away your unsaved edits?")) return;
      setDirty(false); say("Unsaved edits discarded.", "good"); show(currentTab); return;
    }
    const e = undoStack[undoStack.length - 1]; if (!e) return;
    $("undo").disabled = true;
    try {
      for (const o of e.ops) await api(o.p, { method: o.m, headers: { Prefer: o.h || MIN }, body: o.b == null ? undefined : JSON.stringify(o.b) });
      undoStack.pop(); say("Undid: " + e.label, "good");
    } catch (err) { say("Could not undo: " + err.message, "bad"); }
    syncUndo(); show(currentTab);
  }

  // unsaved-changes tracking: the browser warns before leaving with edits that were not saved
  let dirty = false;
  // Save buttons stay faded out and unclickable until something has really been changed.
  const setDirty = (v) => {
    dirty = v; document.body.classList.toggle("clean", !v);
    const top = document.getElementById("save-top"); if (top) top.disabled = !v;
    syncUndo();
  };
  const markDirty = () => setDirty(true);
  document.body.classList.add("clean");
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  let toastTimer;
  function say(text, kind, target) {
    const m = $(target || "msg"); m.textContent = text || ""; m.className = "msg" + (kind ? " " + kind : "");
    if (!target && kind === "good" && text) {
      const t = $("toast"); t.textContent = "\u2713 " + text; t.hidden = false; t.className = "toast show";
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = "toast"; m.textContent = ""; }, 3500);
    }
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

  // Large photos are shrunk (max 1800 px wide) and saved as WebP before upload, so the site stays fast.
  async function prepare(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || !window.createImageBitmap) return file;
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1800 / bmp.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
      canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((res) => canvas.toBlob(res, "image/webp", 0.86));
      if (!blob || (blob.size >= file.size && scale === 1)) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
    } catch (e) { return file; }
  }

  function dropOn(el, handle) {
    ["dragenter", "dragover"].forEach((ev) => el.addEventListener(ev, (e) => { e.preventDefault(); el.classList.add("drag"); }));
    ["dragleave", "drop"].forEach((ev) => el.addEventListener(ev, (e) => { e.preventDefault(); el.classList.remove("drag"); }));
    el.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f) handle(f); });
  }

  // ---------- hero photo: remove the background, crop and center ----------
  // The AI runs inside a sandboxed iframe (bg-remove.html) that cannot see the admin login.
  let bgFrame, bgReady, bgResolve, bgSeq = 0;
  const bgWait = new Map();
  window.addEventListener("message", (e) => {
    if (!bgFrame || e.source !== bgFrame.contentWindow || !e.data) return;
    if (e.data.ready) { bgResolve(); return; }
    const p = bgWait.get(e.data.id);
    if (!p) return;
    bgWait.delete(e.data.id);
    if (e.data.error) p.reject(new Error(e.data.error)); else p.resolve(e.data.blob);
  });
  function removeBg(file) {
    if (!bgFrame) {
      bgReady = new Promise((res) => (bgResolve = res));
      bgFrame = h("iframe", { sandbox: "allow-scripts", src: "bg-remove.html?v=4", hidden: "", title: "Background remover" });
      document.body.append(bgFrame);
    }
    const loaded = Promise.race([bgReady, new Promise((_, rej) => setTimeout(() => rej(new Error("Could not load the background remover. Check your internet connection and try again.")), 30000))]);
    return loaded.then(() => new Promise((resolve, reject) => {
      const id = ++bgSeq;
      bgWait.set(id, { resolve, reject });
      bgFrame.contentWindow.postMessage({ id, blob: file }, "*");
      setTimeout(() => { if (bgWait.delete(id)) reject(new Error("Background removal took too long.")); }, 240000);
    })).catch((err) => { if (/Could not load/.test(err.message)) { bgFrame.remove(); bgFrame = null; } throw err; });
  }

  // share of the picture that is already see-through (a cut-out PNG/WebP)
  function transparentShare(bmp) {
    const c = document.createElement("canvas"); c.width = 120; c.height = Math.max(1, Math.round(120 * bmp.height / bmp.width));
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(bmp, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) n++;
    return n / (d.length / 4);
  }

  // The AI leaves faint specks and blotches in the background. Keep only the biggest solid shape (the person)
  // plus a thin border around it, and firm up the soft edge.
  function cleanAlpha(px, W, H) {
    const N = W * H, label = new Int32Array(N), stack = new Int32Array(N);
    let best = 0, bestSize = 0, id = 0;
    for (let i = 0; i < N; i++) {
      if (label[i] || px[i * 4 + 3] <= 180) continue;
      id++; let sp = 0, size = 0; stack[sp++] = i; label[i] = id;
      while (sp) {
        const p = stack[--sp]; size++;
        const x = p % W;
        if (x > 0 && !label[p - 1] && px[(p - 1) * 4 + 3] > 180) { label[p - 1] = id; stack[sp++] = p - 1; }
        if (x < W - 1 && !label[p + 1] && px[(p + 1) * 4 + 3] > 180) { label[p + 1] = id; stack[sp++] = p + 1; }
        if (p >= W && !label[p - W] && px[(p - W) * 4 + 3] > 180) { label[p - W] = id; stack[sp++] = p - W; }
        if (p < N - W && !label[p + W] && px[(p + W) * 4 + 3] > 180) { label[p + W] = id; stack[sp++] = p + W; }
      }
      if (size > bestSize) { bestSize = size; best = id; }
    }
    if (!best) return;
    const r = Math.max(3, Math.round(Math.min(W, H) * 0.006));
    const grow = (src, len, count, stride) => {   // spread the mask r pixels along one direction
      const out = new Uint8Array(N), cs = new Int32Array(len + 1);
      for (let line = 0; line < count; line++) {
        const base = stride === 1 ? line * W : line, step = stride === 1 ? 1 : W;
        for (let k = 0; k < len; k++) cs[k + 1] = cs[k] + src[base + k * step];
        for (let k = 0; k < len; k++) out[base + k * step] = cs[Math.min(len, k + r + 1)] - cs[Math.max(0, k - r)] > 0 ? 1 : 0;
      }
      return out;
    };
    const m0 = new Uint8Array(N);
    for (let i = 0; i < N; i++) m0[i] = label[i] === best ? 1 : 0;
    const mask = grow(grow(m0, W, H, 1), H, W, W);
    for (let i = 0; i < N; i++) {
      if (!mask[i]) { px[i * 4 + 3] = 0; continue; }
      const t = Math.min(1, Math.max(0, (px[i * 4 + 3] / 255 - 0.12) / 0.78));
      px[i * 4 + 3] = t * t * (3 - 2 * t) * 255;
    }
  }

  // Square 1000 px picture: person centered (by head and shoulders), standing on the bottom edge, filling the height.
  async function processPhoto(file, setStatus) {
    let src = file, removed = false;
    if (transparentShare(await createImageBitmap(file)) < 0.05) {
      removed = true;
      setStatus("Removing the background... (the first time it downloads about 80 MB, please wait)");
      src = await removeBg(file);
    }
    setStatus("Centering the photo...");
    const bmp = await createImageBitmap(src);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0, W, H);
    const img = ctx.getImageData(0, 0, W, H), px = img.data;
    if (removed) { cleanAlpha(px, W, H); ctx.putImageData(img, 0, 0); }
    let top = H, bottom = -1, left = W, right = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (px[(y * W + x) * 4 + 3] > 40) { if (y < top) top = y; if (y > bottom) bottom = y; if (x < left) left = x; if (x > right) right = x; }
    }
    if (bottom < 0) throw new Error("No person found in the picture.");
    // center on the head and shoulders (top 60 % of the person), so raised arms do not pull him sideways
    const limit = top + Math.round((bottom - top) * 0.6);
    let l2 = W, r2 = -1;
    for (let y = top; y <= limit; y++) for (let x = 0; x < W; x++) {
      if (px[(y * W + x) * 4 + 3] > 40) { if (x < l2) l2 = x; if (x > r2) r2 = x; }
    }
    // the head (top 25 % of the person) is what gets centered in the circle, not the shoulders
    let l3 = W, r3 = -1;
    const headLimit = top + Math.round((bottom - top) * 0.25);
    for (let y = top; y <= headLimit; y++) for (let x = 0; x < W; x++) {
      if (px[(y * W + x) * 4 + 3] > 40) { if (x < l3) l3 = x; if (x > r3) r3 = x; }
    }
    const cx = (l3 + r3) / 2, OUT = 1000;
    // Size so the shoulders are about 86 % of the picture wide (like a big portrait), the head sits a little below the top
    // and the body is cut off at the bottom. Arms may touch the side edges.
    const margin = 0.14, shoulders = r2 - l2 + 1;
    const s = Math.max((OUT * 0.86) / shoulders, (OUT * (1 - margin)) / (bottom - top + 1));
    const out = document.createElement("canvas"); out.width = OUT; out.height = OUT;
    out.getContext("2d").drawImage(c, OUT / 2 - cx * s, margin * OUT - top * s, W * s, H * s);
    const blob = await new Promise((res) => out.toBlob(res, "image/webp", 0.9));
    if (!blob) throw new Error("Could not save the processed photo.");
    return new File([blob], "photo.webp", { type: "image/webp" });
  }

  async function upload(file, folder) {
    file = await prepare(file);
    if (file.size > 5 * 1024 * 1024) throw new Error("File is too big (max 5 MB, this one is " + (file.size / 1048576).toFixed(1) + " MB).");
    const path = folder + "/" + Date.now() + "-" + slug(file.name);
    const t = await token();
    const r = await fetch(BASE + "/storage/v1/object/portfolio/" + path, {
      method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + t, "Content-Type": file.type, "x-upsert": "false" }, body: file,
    });
    if (!r.ok) { let m = "Upload failed"; try { m = (await r.json()).message || m; } catch (e) {} throw new Error(m); }
    return BASE + "/storage/v1/object/public/portfolio/" + path;
  }

  // ---------- profile text ----------
  // [key, label, kind, wide?]  kinds: input, textarea, image, pdf
  const SECTIONS = [
    ["Photo", "Uploads go live after you press Save.", [
      ["photo_url", "Hero photo", "image"],
    ]],
    ["Hero", "The first screen of the site.", [
      ["hero_hello", "Greeting", "input"], ["hero_name", "Name", "input"],
      ["hero_pill", "Badge", "input"], ["hero_tagline", "Tagline (put *stars* around highlighted words)", "input"],
      ["hero_lead", "Intro", "textarea", true],
    ]],
    ["About", "The About text and the four facts beside it.", [
      ["about_1", "Paragraph 1", "textarea", true], ["about_2", "Paragraph 2", "textarea", true],
      ["fact_1_label", "Fact 1 label", "input"], ["fact_1_value", "Fact 1 value", "input"],
      ["fact_2_label", "Fact 2 label", "input"], ["fact_2_value", "Fact 2 value", "input"],
      ["fact_3_label", "Fact 3 label", "input"], ["fact_3_value", "Fact 3 value", "input"],
      ["fact_4_label", "Fact 4 label", "input"], ["fact_4_value", "Fact 4 value", "input"],
    ]],
    ["Menu & section titles", "Leave empty to keep the current words.", [
      ["nav_about", "Menu: About", "input"], ["nav_projects", "Menu: Projects", "input"], ["nav_skills", "Menu: Skills", "input"],
      ["nav_activity", "Menu: Activity", "input"], ["nav_hackathons", "Menu: Hackathons", "input"], ["nav_contact", "Menu: Contact", "input"],
      ["title_projects", "Projects title", "input"], ["title_skills", "Skills title", "input"],
      ["title_activity", "Code activity title", "input"], ["title_hackathons", "Hackathons title", "input"],
    ]],
    ["Code activity accounts", "The stats come live from these accounts. A change shows on a visitor's next page load.", [
      ["github_user", "GitHub username", "input"], ["leetcode_user", "LeetCode username", "input"],
      ["github_hide_repos", "GitHub repos to hide from the list (comma separated)", "input", true],
      ["github_extra_repos", "Extra repos added by hand (owner/name, comma separated)", "input", true],
      ["github_repo_order", "Order of the repos on the site (comma separated)", "input", true],
    ]],
    ["Contact & links", "", [
      ["contact_intro", "Contact intro", "textarea", true], ["contact_email", "Email", "input", true],
      ["github_url", "GitHub", "input"], ["linkedin_url", "LinkedIn", "input"], ["leetcode_url", "LeetCode", "input"],
    ]],
    ["Footer", "", [["footer_text", "Footer text", "input", true]]],
  ];
  const PROFILE = SECTIONS.flatMap((s) => s[2]);

  function mediaField(k, label, kind, value, fallback) {
    const input = h("input", { type: "hidden", name: k });
    // nothing saved yet: start from the file the site already uses, so it shows here and is kept when you press Save
    input.value = value || (fallback ? fallback.replace(/^\.\.\//, "") : "");
    const src = (v) => (/^https?:/.test(v) ? v : "../" + v);
    const preview = h("div", { class: "media-prev" });
    const circle = h("div", { class: "media-circle" });
    const status = h("span", { class: "hint" });
    const picker = h("input", { type: "file", hidden: "", accept: kind === "pdf" ? "application/pdf" : "image/jpeg,image/png,image/webp" });
    const pickBtn = h("button", { class: "btn ghost sm", type: "button", onclick: () => picker.click() }, "Upload");
    const removeBtn = h("button", { class: "btn danger sm", type: "button", onclick: () => { input.value = ""; markDirty(); draw(); status.textContent = "Removed. Press Save to apply."; } }, "Remove");
    function draw() { drawMain(); syncCircle(); }
    function syncCircle() {
      if (kind !== "image") return;
      const im = preview.querySelector("img");
      circle.replaceChildren();
      if (im) circle.append(h("div", { class: "mc-ring" }, h("img", { alt: "", src: im.getAttribute("src") })));
      else circle.append(h("div", { class: "mc-ring" }, h("span", { class: "media-empty" }, "No photo")));
    }
    function drawMain() {
      preview.replaceChildren();
      const v = input.value;
      if (!v && fallback) {
        // nothing uploaded yet: show the file the site is using now (it lives in the site's own folder)
        if (kind === "image") {
          const i = h("img", { alt: "", src: fallback });
          i.addEventListener("error", () => preview.replaceChildren(h("span", { class: "media-empty" }, "No photo yet")));
          preview.append(i);
        } else preview.append(h("a", { href: fallback, target: "_blank", rel: "noopener" }, "Open current resume \u2197"));
        preview.append(h("small", { class: "media-note" }, "Built-in file in use. Upload to replace it."));
        pickBtn.textContent = "Replace"; removeBtn.hidden = true; return;
      }
      if (!v) { preview.append(h("span", { class: "media-empty" }, kind === "pdf" ? "No PDF yet" : "No photo yet")); pickBtn.textContent = "Upload"; removeBtn.hidden = true; return; }
      if (kind === "image") { const i = h("img", { alt: "", src: src(v) }); i.addEventListener("error", () => preview.replaceChildren(h("span", { class: "media-empty" }, "Image not found"))); preview.append(i); }
      else preview.append(h("a", { href: src(v), target: "_blank", rel: "noopener" }, "Open current resume \u2197"));
      pickBtn.textContent = "Replace"; removeBtn.hidden = false;
    }
    const take = async (file) => {
      
      status.textContent = "Uploading..."; pickBtn.disabled = true;
      try { input.value = await upload(k === "photo_url" ? await processPhoto(file, (t) => (status.textContent = t)) : file, "profile"); markDirty(); draw(); status.textContent = "Done. Press Save to apply."; }
      catch (e) { status.textContent = e.message; }
      pickBtn.disabled = false; picker.value = "";
    };
    picker.addEventListener("change", () => picker.files[0] && take(picker.files[0]));
    dropOn(preview, take);
    draw();
    return h("div", { class: "media" }, h("label", null, label), h("div", { class: "media-row" + (kind === "image" ? " with-circle" : "") }, preview,
      kind === "image" ? h("div", { class: "media-circle-wrap" }, circle) : "",
      h("div", { class: "media-acts" }, pickBtn, removeBtn, status,
        "")), input, picker);
  }

  // the photo and resume files the site already has, used for the preview until something is uploaded
  async function siteDefaults() {
    const d = {};
    try {
      const doc = new DOMParser().parseFromString(await (await fetch("../index.html")).text(), "text/html");
      const img = doc.querySelector(".hero .photo");
      if (img && img.getAttribute("src")) d.photo_url = "../" + img.getAttribute("src");
    } catch (e) {}
    try { if ((await fetch("../resume.pdf", { method: "HEAD" })).ok) d.resume_url = "../resume.pdf"; } catch (e) {}
    return d;
  }

  // Every public repo (own and contributed) in one box, each with a tick to show or hide it.
  // The ticks write into the hidden "repos to hide" value, so saving works as before.
  async function repoPicker(form) {
    const box = form.elements.github_hide_repos, extraBox = form.elements.github_extra_repos, orderBox = form.elements.github_repo_order;
    [box, extraBox, orderBox].forEach((b) => { b.type = "hidden"; b.parentElement.hidden = true; });
    const list = h("div", { class: "repo-box" });
    const note = h("p", { class: "hint" }, "Loading your repos from GitHub...");
    const addIn = h("input", { type: "text", placeholder: "Add a repo you contributed to: owner/name or its GitHub link" });
    const addBtn = h("button", { class: "btn ghost sm", type: "button" }, "Add");
    const addRow = h("div", { class: "repo-add" }, addIn, addBtn);
    const wrap = h("div", { class: "full" }, h("label", null, "GitHub repos shown on the site"), list, addRow, note);
    box.parentElement.after(wrap);
    const user = (form.elements.github_user.value.trim() || "Siddu3457");
    const lc = (x) => x.toLowerCase();
    const found = new Map(); // full_name -> repo info
    let items = [];          // the repos in the order shown (and saved)
    const split = (v) => v.split(",").map((x) => x.trim()).filter(Boolean);
    const gh = async (u) => { const r = await fetch("https://api.github.com/" + u); if (!r.ok) throw new Error(r.status); return r.json(); };
    const isOwn = (r) => lc(r.full_name.split("/")[0]) === lc(user);
    const keyOf = (r) => (isOwn(r) ? r.full_name.split("/")[1] : r.full_name);
    function move(i, dir) {
      const j = i + dir; if (j < 0 || j >= items.length) return;
      [items[i], items[j]] = [items[j], items[i]];
      orderBox.value = items.map(keyOf).join(", "); markDirty(); render();
    }
    function render() {
      list.replaceChildren();
      split(extraBox.value).forEach((n) => { if (!found.has(lc(n))) found.set(lc(n), { full_name: n, added: true }); });
      [...found.values()].forEach((r) => { if (!items.includes(r)) items.push(r); });
      // every repo that isn't yours is saved in the list, so the site shows it whenever it is ticked
      extraBox.value = items.map((r) => r.full_name).filter((n) => lc(n.split("/")[0]) !== lc(user)).join(", ");
      items.forEach((r, i) => {
        const name = r.full_name.split("/")[1], key = keyOf(r);
        const cb = h("input", { type: "checkbox" });
        cb.checked = !split(box.value).some((x) => x === key || x === name);
        cb.addEventListener("change", () => {
          const rest = split(box.value).filter((x) => x !== key && x !== name);
          if (!cb.checked) rest.push(key);
          box.value = rest.join(", "); markDirty();
        });
        const up = h("button", { class: "icon", type: "button", title: "Move up", disabled: i === 0 ? "" : false, onclick: (e) => { e.preventDefault(); move(i, -1); } }, "\u2191");
        const down = h("button", { class: "icon", type: "button", title: "Move down", disabled: i === items.length - 1 ? "" : false, onclick: (e) => { e.preventDefault(); move(i, 1); } }, "\u2193");
        list.append(h("label", { class: "repo-item" }, cb, h("span", { class: "tick" }), h("span", { class: "rn", title: r.full_name }, name), h("span", { class: "repo-mv" }, up, down)));
      });
    }
    addBtn.addEventListener("click", () => {
      const m = addIn.value.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/, "").replace(/\/+$/, "").match(/^([\w.-]+)\/([\w.-]+)/);
      if (!m) { note.textContent = "Type it as owner/name, for example octocat/hello-world."; return; }
      const n = m[1] + "/" + m[2];
      if (!split(extraBox.value).some((x) => lc(x) === lc(n))) extraBox.value = split(extraBox.value).concat(n).join(", ");
      addIn.value = ""; markDirty(); render(); note.textContent = "Added. Press Save profile to apply.";
    });
    addIn.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addBtn.click(); } });
    // apply the saved order; repos not in it keep the newest-first order after the ordered ones
    const applyOrder = () => {
      const saved = split(orderBox.value).map(lc);
      const rank = (r) => { const i = saved.indexOf(lc(keyOf(r))); return i < 0 ? 1e6 : i; };
      items = [...found.values()].map((r, n) => [r, n]).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map((x) => x[0]);
    };
    try {
      (await gh("users/" + user + "/repos?sort=pushed&per_page=100")).forEach((r) => found.set(lc(r.full_name), { full_name: r.full_name, seen: true }));
      const seenOther = (n) => { if (n && lc(n.split("/")[0]) !== lc(user) && !found.has(lc(n))) found.set(lc(n), { full_name: n, seen: true }); };
      const tries = [
        gh("search/issues?q=author:" + user + "+type:pr+is:public&per_page=100").then((d) => d.items.forEach((i) => seenOther(i.repository_url.replace("https://api.github.com/repos/", "")))),
        gh("search/commits?q=author:" + user + "&per_page=100").then((d) => d.items.forEach((i) => seenOther(i.repository && i.repository.full_name))),
        gh("users/" + user + "/events/public?per_page=100").then((d) => d.forEach((e) => seenOther(e.repo && e.repo.name))),
      ];
      await Promise.allSettled(tries);
      split(extraBox.value).forEach((n) => { if (!found.has(lc(n))) found.set(lc(n), { full_name: n, added: true }); });
      applyOrder(); render();
      note.textContent = "Tick = shown on the site. Use the arrows to change the order. If a repo you contributed to is missing, add it above. Press Save profile to apply.";
    } catch (e) { applyOrder(); render(); note.textContent = "Could not load repos from GitHub (" + e.message + "). You can still add repos by hand."; }
  }

  async function profileTab(panel) {
    const defaults = await siteDefaults();
    const rows = await api("/rest/v1/site_content?select=key,value");
    const cur = {}; rows.forEach((r) => (cur[r.key] = r.value));
    const form = h("form");
    form.append(h("p", { class: "hint intro" }, "Leave a box empty to keep the text already written in the site's HTML."));
    SECTIONS.forEach(([title, hint, fields]) => {
      const grid = h("div", { class: "grid" });
      fields.forEach(([k, label, kind, wide]) => {
        if (kind === "image" || kind === "pdf") { grid.append(h("div", null, mediaField(k, label, kind, cur[k], defaults[k]))); return; }
        const f = h(kind === "textarea" ? "textarea" : "input", { id: "p-" + k, name: k });
        f.value = cur[k] || "";
        grid.append(h("div", { class: wide ? "full" : "" }, h("label", { for: "p-" + k }, label), f));
      });
      form.append(h("section", { class: "card" }, h("h2", null, title), hint ? h("p", { class: "hint" }, hint) : "", grid));
    });
    repoPicker(form);
    const save = h("button", { class: "btn", type: "submit" }, "Save profile");
    form.append(h("div", { class: "savebar" }, save));
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); save.disabled = true;
      try {
        const body = PROFILE.map(([k]) => ({ key: k, value: form.elements[k].value.trim(), updated_at: new Date().toISOString() }));
        await api("/rest/v1/site_content?on_conflict=key", { method: "POST", headers: { Prefer: UPSERT }, body: JSON.stringify(body) });
        const changed = body.filter((r) => (cur[r.key] || "") !== r.value);
        if (changed.length) record("Saved profile", [{ m: "POST", p: "/rest/v1/site_content?on_conflict=key", h: UPSERT, b: changed.map((r) => ({ key: r.key, value: cur[r.key] || "", updated_at: new Date().toISOString() })) }]);
        body.forEach((r) => (cur[r.key] = r.value));
        setDirty(false); say("Profile saved. The site shows it on the next page load.", "good");
      } catch (err) { say("Could not save: " + err.message, "bad"); }
      save.disabled = false;
    });
    panel.append(form);
  }

  // ---------- list editors (projects, skills, events) ----------
  // ["key", "Label", "type", required?, "full"?]   type "heading" starts a new group of fields
  const TABLES = {
    projects: {
      title: "Project", plural: "projects", folder: "projects", label: (r) => r.title,
      thumb: (r) => r.image_url, badge: (r) => r.category.toUpperCase(),
      sub: (r) => (r.tags || []).join(", "),
      fields: [
        ["_", "Basics", "heading"],
        ["title", "Title", "text", true], ["category", "Category", "select:web,ai"],
        ["description", "Description", "textarea", true, "full"], ["proof", "Proof line (optional, shown in italics)", "text", false, "full"],
        ["_", "Tech", "heading"],
        ["tags", "Tags, comma separated (they also link skills to this project)", "tags", false, "full"],
        ["_", "Picture", "heading"],
        ["image_url", "Preview image", "image", false, "full"],
        ["_", "Links", "heading"],
        ["live_url", "Live link", "text"], ["github_url", "GitHub link", "text"], ["story_url", "Story page (e.g. story-briefready.html)", "text", false, "full"],
        ["_", "Display", "heading"],
        ["sort_order", "Order (smaller shows first)", "number"], ["published", "Show on the site", "bool"],
      ],
      blank: { category: "web", tags: [], sort_order: 1000, published: true },
    },
    skills: {
      title: "Skill", plural: "skills", folder: "skills", label: (r) => r.name,
      badge: (r) => r.group_name, sub: () => "",
      fields: [
        ["name", "Skill (match a project tag to make it clickable)", "text", true], ["group_name", "Group (e.g. Languages, Frontend)", "text", true],
        ["sort_order", "Order (smaller shows first)", "number"], ["published", "Show on the site", "bool"],
      ],
      blank: { group_name: "Languages", sort_order: 1000, published: true },
    },
    events: {
      title: "Hackathon or certificate", plural: "hackathons & certificates", folder: "events", label: (r) => r.title,
      thumb: (r) => r.image_url, badge: (r) => r.kind, sub: (r) => r.date_label + (r.org ? " \u00b7 " + r.org : ""),
      fields: [
        ["_", "Basics", "heading"],
        ["title", "Title", "text", true], ["kind", "Type", "select:hackathon,certificate"],
        ["date_label", "Date, as shown (e.g. 17-20 DEC 2026)", "text", true], ["org", "Organiser / team", "text"],
        ["description", "Description", "textarea", true, "full"], ["tags", "Tags, comma separated", "tags", false, "full"],
        ["_", "Pictures", "heading"],
        ["image_url", "Card image (shown on the card)", "image", false, "full"],
        ["large_image_url", "Large image for the pop-up (optional, can be the same)", "image", false, "full"],
        ["_", "Button", "heading"],
        ["link_url", "Link (certificate PDF, project, ...)", "file", false, "full"], ["link_label", "Button text", "text"],
        ["_", "Display", "heading"],
        ["sort_order", "Order (smaller shows first)", "number"], ["published", "Show on the site", "bool"],
      ],
      blank: { kind: "certificate", tags: [], sort_order: 1000, link_label: "View certificate", published: true },
    },
  };

  const previewUrl = (v) => (/^https?:/.test(v) ? v : "../" + v);

  async function listTab(panel, name) {
    const cfg = TABLES[name];
    const rows = await api("/rest/v1/" + name + "?select=*&order=sort_order.asc,created_at.asc");
    const editor = h("div");
    const list = h("div", { class: "card list" });
    panel.append(
      h("div", { class: "listhead" }, h("h2", null, cfg.plural.charAt(0).toUpperCase() + cfg.plural.slice(1), h("small", null, " " + rows.length)),
        h("button", { class: "btn sm", type: "button", onclick: () => (name === "projects" ? fromGithub() : edit(cfg.blank, null)) }, "+ Add " + cfg.title.toLowerCase())),
      editor, list);
    if (!rows.length) list.append(h("p", { class: "muted" }, "Nothing here yet."));

    async function patch(id, body) {
      await api("/rest/v1/" + name + "?id=eq." + encodeURIComponent(id), { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(body) });
    }
    async function move(i, dir) {
      const order = rows.slice(); const j = i + dir;
      [order[i], order[j]] = [order[j], order[i]];
      try {
        const moved = order.map((r, n) => [r, (n + 1) * 10]).filter(([r, o]) => r.sort_order !== o);
        await Promise.all(moved.map(([r, o]) => patch(r.id, { sort_order: o })));
        record("Moved " + cfg.title.toLowerCase() + ' "' + cfg.label(order[j]) + '"', moved.map(([r]) => ({ m: "PATCH", p: "/rest/v1/" + name + "?id=eq." + encodeURIComponent(r.id), b: { sort_order: r.sort_order } })));
        show(name);
      } catch (e) { say("Could not reorder: " + e.message, "bad"); }
    }
    async function del(r) {
      if (!confirm('Delete "' + cfg.label(r) + '"? (Undo can bring it back.)')) return;
      try { await api("/rest/v1/" + name + "?id=eq." + encodeURIComponent(r.id), { method: "DELETE", headers: { Prefer: "return=minimal" } }); record("Deleted " + cfg.title.toLowerCase() + ' "' + cfg.label(r) + '"', [{ m: "POST", p: "/rest/v1/" + name, b: r }]); say("Deleted. You can press Undo to bring it back.", "good"); show(name); }
      catch (e) { say("Could not delete: " + e.message, "bad"); }
    }

    rows.forEach((r, i) => {
      const t = cfg.thumb && cfg.thumb(r);
      list.append(h("div", { class: "item" + (r.published ? "" : " off") },
        t ? h("img", { class: "item-img", alt: "", src: previewUrl(t) }) : "",
        h("div", { class: "item-main" },
          h("b", null, cfg.label(r), " ", h("span", { class: "pill" }, cfg.badge(r)), r.published ? "" : h("span", { class: "pill off" }, "hidden")),
          cfg.sub(r) ? h("small", null, cfg.sub(r)) : ""),
        h("div", { class: "acts" },
          h("button", { class: "icon", type: "button", title: "Move up", disabled: i === 0 ? "" : false, onclick: () => move(i, -1) }, "\u2191"),
          h("button", { class: "icon", type: "button", title: "Move down", disabled: i === rows.length - 1 ? "" : false, onclick: () => move(i, 1) }, "\u2193"),
          h("button", { class: "btn ghost sm", type: "button", onclick: () => patch(r.id, { published: !r.published }).then(() => { record((r.published ? "Hid " : "Showed ") + '"' + cfg.label(r) + '"', [{ m: "PATCH", p: "/rest/v1/" + name + "?id=eq." + encodeURIComponent(r.id), b: { published: r.published } }]); show(name); }).catch((e) => say(e.message, "bad")) }, r.published ? "Hide" : "Show"),
          h("button", { class: "btn ghost sm", type: "button", onclick: () => edit(r, r.id) }, "Edit"),
          h("button", { class: "btn danger sm", type: "button", onclick: () => del(r) }, "Delete"))));
    });


    // Add project: ask for the GitHub link first and fill in everything GitHub knows.
    function fromGithub() {
      editor.replaceChildren();
      const input = h("input", { type: "text", placeholder: "https://github.com/owner/repo", autocomplete: "off" });
      const go = h("button", { class: "btn", type: "button" }, "Fetch details");
      const skip = h("button", { class: "btn ghost sm", type: "button", onclick: () => edit(cfg.blank, null) }, "Skip, I'll fill it in by hand");
      const cancel = h("button", { class: "btn ghost sm", type: "button", onclick: () => editor.replaceChildren() }, "Cancel");
      const status = h("p", { class: "hint" }, "Paste the project's GitHub link. The title, description, tags and links are filled in for you, and you can still edit everything before saving.");
      const card = h("div", { class: "card editor" }, h("h2", null, "Add project from GitHub"), h("div", { class: "repo-add" }, input, go), status, h("div", { class: "acts" }, skip, cancel));
      editor.append(card); input.focus();
      const pretty = (n) => n.replace(/[-_]+/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());
      async function fetchIt() {
        const m = input.value.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\.git$/, "").replace(/[?#].*$/, "").replace(/\/+$/, "").match(/^([\w.-]+)\/([\w.-]+)/);
        if (!m) { status.textContent = "That doesn't look like a GitHub repo link. Use https://github.com/owner/repo"; return; }
        const base = "https://api.github.com/repos/" + m[1] + "/" + m[2];
        const dup = rows.find((r) => r.github_url && r.github_url.toLowerCase().replace(/\/+$/, "").endsWith("/" + (m[1] + "/" + m[2]).toLowerCase()));
        if (dup && !confirm('"' + dup.title + '" already uses this repo. Add it again?')) return;
        go.disabled = true; status.textContent = "Fetching from GitHub...";
        try {
          const r = await fetch(base);
          if (r.status === 404) throw new Error("Repo not found (is it private?)");
          if (r.status === 403) throw new Error("GitHub is busy, try again in a minute");
          if (!r.ok) throw new Error("GitHub error " + r.status);
          const repo = await r.json();
          const [langs, readme] = await Promise.all([
            fetch(base + "/languages").then((x) => (x.ok ? x.json() : {})).catch(() => ({})),
            fetch(base + "/readme", { headers: { Accept: "application/vnd.github.raw" } }).then((x) => (x.ok ? x.text() : "")).catch(() => ""),
          ]);
          let desc = repo.description || "";
          if (!desc) {
            const para = readme.replace(/<[^>]+>/g, "").split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !/^(#|!\[|\[!\[|```|---|\||[-*] )/.test(p));
            if (para) desc = para.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").replace(/\s+/g, " ").slice(0, 300);
          }
          const tags = [...new Set([...(repo.topics || []), ...Object.keys(langs).slice(0, 4)].map((t) => t.toLowerCase()))].slice(0, 8);
          const ai = /\b(ai|ml|machine-learning|deep-learning|llm|nlp|gpt|neural)\b/i.test((repo.topics || []).join(" ") + " " + (repo.description || ""));
          const home = repo.homepage && /^https?:\/\//i.test(repo.homepage) ? repo.homepage : "";
          // Picture: a screenshot of the live website (homepage link, or GitHub Pages), else the README image, else GitHub's repo card.
          const site = home || (repo.has_pages ? "https://" + m[1].toLowerCase() + ".github.io/" + (m[2].toLowerCase() === m[1].toLowerCase() + ".github.io" ? "" : m[2] + "/") : "");
          let img = "";
          if (site) img = "https://image.thum.io/get/width/1200/crop/750/noanimate/" + site;
          else {
            const im = readme.match(/!\[[^\]]*\]\(\s*<?([^)\s>]+)/) || readme.match(/<img[^>]+src=["']([^"']+)["']/i);
            if (im && !/(shields\.io|badge|github\.com\/[^/]+\/[^/]+\/(actions|workflows)|\.svg(\?|$))/i.test(im[1])) {
              const u = im[1].trim();
              img = /^https?:\/\//i.test(u) ? u : "https://raw.githubusercontent.com/" + m[1] + "/" + m[2] + "/" + (repo.default_branch || "main") + "/" + u.replace(/^\.?\//, "");
            }
          }
          if (!img) img = "https://opengraph.githubassets.com/1/" + m[1] + "/" + m[2];
          const top = Math.max(0, ...rows.map((x) => x.sort_order || 0));
          edit({ ...cfg.blank, title: pretty(repo.name), description: desc, image_url: img, tags, category: ai ? "ai" : "web", github_url: repo.html_url, live_url: site, sort_order: top + 10 }, null);
          markDirty();
          say("Filled in from GitHub. Check it, add a picture if you like, then press Save.", "good");
        } catch (e) { status.textContent = "Could not fetch: " + e.message + ". You can try again or skip."; }
        go.disabled = false;
      }
      go.addEventListener("click", fetchIt);
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); fetchIt(); } });
    }

    function edit(row, id) {
      editor.replaceChildren();
      const form = h("form", { class: "card editor" });
      form.append(h("h2", null, (id ? "Edit " : "Add ") + cfg.title.toLowerCase()));
      let grid = h("div", { class: "grid" });
      form.append(grid);
      cfg.fields.forEach(([k, label, type, req, span]) => {
        if (type === "heading") {
          form.append(h("h3", { class: "grp" }, label)); grid = h("div", { class: "grid" }); form.append(grid); return;
        }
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
          if (type === "image" || type === "file") {
            const picker = h("input", { type: "file", hidden: "", accept: type === "image" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf" });
            const status = h("span", { class: "hint" });
            const prev = h("div", { class: "media-prev small" });
            const pickBtn = h("button", { class: "btn ghost sm", type: "button", onclick: () => picker.click() }, "Upload");
            const draw = () => {
              prev.replaceChildren(); const v = f.value.trim();
              if (type === "image" && v) prev.append(h("img", { alt: "", src: previewUrl(v) }));
              else prev.append(h("span", { class: "media-empty" }, v ? "File set" : "Nothing yet"));
              prev.hidden = type === "file" && !v;
            };
            f.addEventListener("input", draw); draw();
            const take = async (file) => {
              
              status.textContent = "Uploading..."; pickBtn.disabled = true;
              try { f.value = await upload(file, cfg.folder); status.textContent = "Uploaded."; f.dispatchEvent(new Event("input", { bubbles: true })); }
              catch (e) { status.textContent = e.message; }
              pickBtn.disabled = false; picker.value = "";
            };
            picker.addEventListener("change", () => picker.files[0] && take(picker.files[0]));
            dropOn(prev, take);
            wrap.append(prev, f, h("div", { class: "media-acts" }, pickBtn, status, picker));
          } else wrap.append(f);
        }
        grid.append(wrap);
      });
      if (name !== "skills") {
        const pv = h("div", { class: "pv" });
        form.append(h("h3", { class: "grp" }, "Preview"), pv);
        const render = () => {
          const v = (k) => (form.elements[k] ? form.elements[k].value.trim() : "");
          const img = v("image_url");
          const tags = v("tags").split(",").map((s) => s.trim()).filter(Boolean);
          const links = [v("live_url") && "Live \u2197", v("github_url") && "GitHub \u2197", v("story_url") && "Story \u2192", v("link_url") && (v("link_label") || "View") + " \u2197"].filter(Boolean);
          pv.replaceChildren(h("div", { class: "pv-card" },
            img ? h("img", { alt: "", src: previewUrl(img) }) : "",
            h("div", null,
              name === "events" ? h("small", { class: "pv-date" }, v("date_label")) : "",
              h("h4", null, v("title") || "Title"),
              name === "events" && v("org") ? h("small", null, v("org")) : "",
              h("p", null, v("description") || "Description..."),
              v("proof") ? h("p", { class: "pv-proof" }, v("proof")) : "",
              h("div", { class: "pv-tags" }, tags.map((t) => h("span", null, t))),
              h("div", { class: "pv-links" }, links.map((l) => h("span", null, l))))));
        };
        form.addEventListener("input", render); render();
      }
      const save = h("button", { class: "btn", type: "submit" }, "Save");
      form.append(h("div", { class: "savebar" }, h("button", { class: "btn ghost", type: "button", onclick: () => { if (!dirty || confirm("Discard your unsaved changes?")) { setDirty(false); editor.replaceChildren(); } } }, "Cancel"), save));
      form.addEventListener("submit", async (e) => {
        e.preventDefault(); save.disabled = true;
        const body = {};
        cfg.fields.forEach(([k, , type]) => {
          if (type === "heading") return;
          const f = form.elements[k];
          if (type === "bool") body[k] = f.checked;
          else if (type === "tags") body[k] = f.value.split(",").map((s) => s.trim()).filter(Boolean);
          else if (type === "number") body[k] = parseInt(f.value, 10) || 0;
          else { const v = f.value.trim(); body[k] = v === "" && !["title", "description", "date_label", "name", "group_name", "link_label"].includes(k) ? null : v; }
        });
        try {
          if (id) {
            await patch(id, body);
            const old = {}; Object.keys(body).forEach((k) => (old[k] = row[k] === undefined ? null : row[k]));
            record("Edited " + cfg.title.toLowerCase() + ' "' + (body.title || body.name || "") + '"', [{ m: "PATCH", p: "/rest/v1/" + name + "?id=eq." + encodeURIComponent(id), b: old }]);
          } else {
            const made = await api("/rest/v1/" + name, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(body) });
            if (made && made[0]) record("Added " + cfg.title.toLowerCase() + ' "' + (body.title || body.name || "") + '"', [{ m: "DELETE", p: "/rest/v1/" + name + "?id=eq." + encodeURIComponent(made[0].id) }]);
          }
          setDirty(false); say("Saved. The site shows it on the next page load.", "good"); show(name);
        } catch (err) { say("Could not save: " + err.message, "bad"); save.disabled = false; }
      });
      editor.append(form);
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // ---------- messages from the contact form ----------
  async function refreshBadge() {
    try {
      const unread = await api("/rest/v1/messages?select=id&read=eq.false");
      const b = document.querySelector('#tabs [data-tab="messages"]');
      b.textContent = unread.length ? "Messages (" + unread.length + ")" : "Messages";
    } catch (e) {}
  }
  async function messagesTab(panel) {
    const rows = await api("/rest/v1/messages?select=*&order=created_at.desc");
    const list = h("div", { class: "card list" });
    panel.append(h("div", { class: "listhead" }, h("h2", null, "Messages", h("small", null, " " + rows.length))), list);
    if (!rows.length) list.append(h("p", { class: "muted" }, "No messages yet. Messages sent through the contact form appear here (they are also emailed to you)."));
    rows.forEach((r) => list.append(h("div", { class: "msgrow" + (r.read ? "" : " unread") },
      h("div", { class: "item-main" },
        h("b", null, r.name, " ", h("span", { class: "pill" }, new Date(r.created_at).toLocaleString()), r.read ? "" : h("span", { class: "pill new" }, "new")),
        h("small", null, h("a", { href: "mailto:" + r.email + "?subject=" + encodeURIComponent("Re: your message") }, r.email)),
        h("p", { class: "msgtext" }, r.message)),
      h("div", { class: "acts" },
        h("button", { class: "btn ghost sm", type: "button", onclick: async () => { try { await api("/rest/v1/messages?id=eq." + r.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ read: !r.read }) }); record(r.read ? "Marked message unread" : "Marked message read", [{ m: "PATCH", p: "/rest/v1/messages?id=eq." + r.id, b: { read: r.read } }]); show("messages"); } catch (e) { say(e.message, "bad"); } } }, r.read ? "Mark unread" : "Mark read"),
        h("button", { class: "btn danger sm", type: "button", onclick: async () => { if (!confirm("Delete this message? (Undo can bring it back.)")) return; try { await api("/rest/v1/messages?id=eq." + r.id, { method: "DELETE", headers: { Prefer: "return=minimal" } }); record("Deleted message from " + r.name, [{ m: "POST", p: "/rest/v1/messages", b: r }]); show("messages"); } catch (e) { say(e.message, "bad"); } } }, "Delete")))));
    refreshBadge();
  }

  // ---------- backup: everything as one JSON file ----------
  const BACKUP_TABLES = ["site_content", "projects", "skills", "events", "messages"];
  function download(obj, name) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
    const link = h("a", { href: url, download: name });
    document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }
  async function snapshot() {
    const out = { exported_at: new Date().toISOString() };
    for (const t of BACKUP_TABLES) out[t] = await api("/rest/v1/" + t + "?select=*");
    return out;
  }
  async function backup() {
    try { download(await snapshot(), "portfolio-backup-" + new Date().toISOString().slice(0, 10) + ".json"); say("Backup downloaded.", "good"); }
    catch (e) { say("Backup failed: " + e.message, "bad"); }
  }

  // ---------- restore: put a backup file back ----------
  // Makes projects, skills, hackathons and profile text match the file (rows added after the backup are removed).
  // Messages are only added back, never removed. A backup of the current state is downloaded first.
  async function restore(file) {
    let data;
    try { data = JSON.parse(await file.text()); } catch (e) { say("That is not a valid backup file.", "bad"); return; }
    if (!data || !data.exported_at || !BACKUP_TABLES.every((t) => Array.isArray(data[t]))) { say("That file is not a portfolio backup.", "bad"); return; }
    const when = new Date(data.exported_at).toLocaleString();
    if (!confirm("Restore the backup from " + when + "?\n\n" + data.projects.length + " projects, " + data.skills.length + " skills, " + data.events.length + " hackathons/certificates, " + data.site_content.length + " text values.\n\nChanges made after that backup will be replaced. A backup of the current state is downloaded first, so nothing is lost.")) return;
    const btn = $("restore"); btn.disabled = true;
    try {
      say("Saving a backup of the current state first...");
      download(await snapshot(), "portfolio-before-restore-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + ".json");
      for (const t of BACKUP_TABLES) {
        const pk = t === "site_content" ? "key" : "id", rows = data[t];
        say("Restoring " + t.replace("_", " ") + "...");
        if (rows.length) await api("/rest/v1/" + t + "?on_conflict=" + pk, { method: "POST", headers: { Prefer: UPSERT }, body: JSON.stringify(rows) });
        if (t === "messages") continue;
        const keep = rows.map((r) => '"' + String(r[pk]).replace(/"/g, "") + '"').join(",");
        await api("/rest/v1/" + t + "?" + pk + "=" + (rows.length ? "not.in.(" + encodeURIComponent(keep) + ")" : "not.is.null"), { method: "DELETE", headers: { Prefer: MIN } });
      }
      undoStack = []; syncUndo();
      say("Backup restored. The site shows it on the next page load.", "good"); show(currentTab);
    } catch (e) { say("Restore failed part way: " + e.message + ". The backup of your previous state was downloaded, you can restore that file.", "bad"); }
    btn.disabled = false;
  }

  // ---------- resume builder ----------
  // Saved as one JSON text in site_content (key resume_json). resume.html draws it.
  const RESUME_TOP = [
    ["name", "Name"], ["headline", "Line under your name"], ["place", "Place"], ["email", "Email"],
    ["phone", "Phone", "Anyone on the internet can see it, so it is safer to leave it empty."],
    ["degree", "Degree"], ["college", "College"], ["years", "College years", "For example: 2025 \u2013 2029"], ["cgpa", "CGPA", "For example: CGPA 8.5 / 10"],
  ];
  const RESUME_LISTS = [
    ["experience", "Experience", "Add job", "role", "Job", [["role", "Role"], ["org", "Company or place"], ["dates", "Dates"], ["details", "What you did (one point per line)", "area"]]],
    ["projects", "Projects", "Add project", "title", "Project", [["title", "Project name"], ["dates", "Dates"], ["sub", "Team, tech or one-line summary"], ["link", "Link (https://...)"], ["details", "What it does (one point per line)", "area"]]],
    ["skills", "Skills", "Add line", "label", "Skill line", [["label", "Heading (e.g. Languages)"], ["items", "Items, comma separated"]]],
    ["events", "Hackathons and events", "Add event", "title", "Event", [["title", "Event"], ["date", "Date"], ["details", "Details (one point per line)", "area"]]],
  ];

  async function resumeFromSite() {
    const [content, projects, skills, events] = await Promise.all([
      api("/rest/v1/site_content?select=key,value"),
      api("/rest/v1/projects?select=*&published=eq.true&order=sort_order.asc"),
      api("/rest/v1/skills?select=*&published=eq.true&order=sort_order.asc"),
      api("/rest/v1/events?select=*&published=eq.true&order=sort_order.asc"),
    ]);
    const c = {}; content.forEach((r) => (c[r.key] = r.value));
    const groups = new Map();
    skills.forEach((s) => { if (!groups.has(s.group_name)) groups.set(s.group_name, []); groups.get(s.group_name).push(s.name); });
    return {
      name: "Siddhartha Kandula", headline: "B.Tech Computer Science student looking for an internship", place: "Chennai, India",
      email: c.contact_email || "", phone: "", degree: "B.Tech, Computer Science and Engineering (2nd year)",
      college: c.fact_2_value || "Amrita Vishwa Vidyapeetham, Chennai", years: "", cgpa: "",
      experience: [],
      projects: projects.map((p) => ({ title: p.title, dates: "", sub: (p.tags || []).join(", "), link: p.live_url || p.github_url || "", details: [p.description, p.proof].filter(Boolean).join("\n") })),
      skills: [...groups].map(([label, items]) => ({ label, items: items.join(", ") })),
      events: events.map((e) => ({ title: e.title, date: e.date_label, details: e.description })),
    };
  }

  async function resumeTab(panel) {
    const rows = await api("/rest/v1/site_content?select=value&key=eq.resume_json");
    let data = null;
    let savedResume = rows[0] ? rows[0].value : null;
    try { data = rows[0] && JSON.parse(rows[0].value); } catch (e) {}
    const fromSite = !data;
    if (!data) data = await resumeFromSite();

    const form = h("form");
    form.append(h("div", { class: "listhead" }, h("h2", null, "Resume"),
      h("a", { class: "btn ghost sm", href: "../resume.html", target: "_blank", rel: "noopener" }, "Open resume page \u2197")));
    form.append(h("p", { class: "hint intro" }, fromSite
      ? "Nothing saved yet, so this is filled in from your site. Check it, then press Save. Everything here is public. Empty boxes don't show on the page."
      : "Everything here is public. Empty boxes don't show on the page."));

    const top = h("section", { class: "card" }, h("h2", null, "About you"));
    const grid = h("div", { class: "grid" });
    RESUME_TOP.forEach(([k, label, hint]) => {
      const f = h("input", { id: "r-" + k, "data-top": k }); f.value = data[k] || "";
      grid.append(h("div", { class: k === "headline" ? "full" : "" }, h("label", { for: "r-" + k }, label), f, hint ? h("small", { class: "hint" }, hint) : ""));
    });
    top.append(grid); form.append(top);

    const lists = {};
    RESUME_LISTS.forEach(([key, title, addLabel, sumKey, noun, fields]) => {
      const box = h("div", { class: "rlist" });
      function addItem(v, open) {
        const sum = h("span", null, v[sumKey] || "New " + noun.toLowerCase());
        const it = h("details", { class: "ritem" }, h("summary", null, sum));
        if (open) it.open = true;
        fields.forEach(([k, label, kind]) => {
          const f = h(kind === "area" ? "textarea" : "input", { "data-f": k }); f.value = v[k] || "";
          if (k === sumKey) f.addEventListener("input", () => { sum.textContent = f.value.trim() || "New " + noun.toLowerCase(); });
          it.append(h("label", null, label), f);
        });
        const move = (dir) => { const sib = dir < 0 ? it.previousElementSibling : it.nextElementSibling; if (sib) { dir < 0 ? box.insertBefore(it, sib) : box.insertBefore(sib, it); markDirty(); } };
        it.append(h("div", { class: "media-acts ritem-acts" },
          h("button", { class: "icon", type: "button", title: "Move up", onclick: () => move(-1) }, "\u2191"),
          h("button", { class: "icon", type: "button", title: "Move down", onclick: () => move(1) }, "\u2193"),
          h("button", { class: "btn danger sm", type: "button", onclick: () => { it.remove(); markDirty(); } }, "Remove")));
        box.append(it);
      }
      (data[key] || []).forEach((v) => addItem(v, false));
      lists[key] = { box, fields };
      form.append(h("section", { class: "card" }, h("h2", null, title), box,
        h("button", { class: "btn ghost sm", type: "button", onclick: () => { addItem({}, true); markDirty(); } }, "+ " + addLabel)));
    });

    const save = h("button", { class: "btn", type: "submit" }, "Save resume");
    form.append(h("div", { class: "savebar" }, save));
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); save.disabled = true;
      const out = {};
      form.querySelectorAll("[data-top]").forEach((f) => (out[f.dataset.top] = f.value.trim()));
      for (const key in lists) {
        out[key] = [...lists[key].box.children].map((it) => {
          const o = {}; lists[key].fields.forEach(([k]) => (o[k] = it.querySelector('[data-f="' + k + '"]').value.trim())); return o;
        }).filter((o) => Object.values(o).some(Boolean));
      }
      try {
        const json = JSON.stringify(out);
        await api("/rest/v1/site_content?on_conflict=key", { method: "POST", headers: { Prefer: UPSERT }, body: JSON.stringify([{ key: "resume_json", value: json, updated_at: new Date().toISOString() }]) });
        record("Saved resume", [savedResume != null
          ? { m: "POST", p: "/rest/v1/site_content?on_conflict=key", h: UPSERT, b: [{ key: "resume_json", value: savedResume, updated_at: new Date().toISOString() }] }
          : { m: "DELETE", p: "/rest/v1/site_content?key=eq.resume_json" }]);
        savedResume = json;
        setDirty(false); say("Resume saved. Open the resume page to see it.", "good");
      } catch (err) { say("Could not save: " + err.message, "bad"); }
      save.disabled = false;
    });
    panel.append(form);
  }

  // ---------- tabs ----------
  async function show(tab) {
    document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
    currentTab = tab;
    const panel = $("panel"); panel.replaceChildren(); setDirty(false);
    try { if (tab === "profile") await profileTab(panel); else if (tab === "messages") await messagesTab(panel); else if (tab === "resume") await resumeTab(panel); else await listTab(panel, tab); }
    catch (e) { say("Could not load: " + e.message, "bad"); }
  }

  async function start() {
    $("login").hidden = true;
    let ok = false;
    try { ok = (await api("/rest/v1/rpc/is_admin", { method: "POST", body: "{}" })) === true; } catch (e) { saveSession(null); }
    if (!ok) { if (session) { saveSession(null); } $("login").hidden = false; say("This account is not an admin.", "bad", "login-msg"); return; }
    $("app").hidden = false; $("who").hidden = false; $("who-email").textContent = session.email || "";
    show("profile"); refreshBadge();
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
  // "Save changes" in the top bar submits whichever form is open (profile or an item editor)
  function openForm() { return document.querySelector("#panel form.editor") || document.querySelector("#panel form"); }
  new MutationObserver(() => { $("save-top").hidden = !openForm(); }).observe($("panel"), { childList: true, subtree: true });
  $("save-top").addEventListener("click", () => { const f = openForm(); if (f && dirty) f.requestSubmit(); });
  $("save-top").disabled = true;
  // nothing changed: a form cannot be submitted (Enter key included)
  document.addEventListener("submit", (e) => { if (!dirty && e.target.closest && e.target.closest("#panel")) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  $("logout").addEventListener("click", async () => {
    try { if (session) await fetch(BASE + "/auth/v1/logout?scope=global", { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + session.access_token } }); } catch (e) {}
    setDirty(false); saveSession(null); location.reload();
  });
  // Sign out automatically after 30 minutes without activity.
  let idle; const bump = () => { clearTimeout(idle); idle = setTimeout(() => { if (session) $("logout").click(); }, 30 * 60 * 1000); };
  ["click", "keydown", "input"].forEach((ev) => document.addEventListener(ev, bump)); bump();
  $("tabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (b) { if (dirty && !confirm("You have unsaved changes. Leave without saving?")) return; say(""); show(b.dataset.tab); } });
  $("backup").addEventListener("click", backup);
  const restorePick = h("input", { type: "file", accept: "application/json,.json", hidden: "" });
  document.body.append(restorePick);
  $("restore").addEventListener("click", () => restorePick.click());
  restorePick.addEventListener("change", () => { const f = restorePick.files[0]; restorePick.value = ""; if (f) restore(f); });
  $("undo").addEventListener("click", undo);
  $("logout").addEventListener("click", () => sessionStorage.removeItem("sb-undo"), true);
  syncUndo();
  document.addEventListener("input", markDirtyIfPanel, true); document.addEventListener("change", markDirtyIfPanel, true);
  function markDirtyIfPanel(e) { if (e.target.closest && e.target.closest("#panel form")) markDirty(); }

  if (session) start();
})();
