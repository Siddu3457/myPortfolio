// Draws resume.pdf on the page, so it can be read on phones too.
// It always shows the current resume.pdf: replace that file and this page updates.
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/";
const pages = document.getElementById("resume-pages");
const status = document.getElementById("resume-status");

// ---------- Resume written in the admin page ----------
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
const okLink = (u) => /^https?:\/\//.test(u || "");
function bullets(text) {
  const items = (text || "").split("\n").map((s) => s.replace(/^\s*[-\u2022*]\s*/, "").trim()).filter(Boolean);
  if (!items.length) return null;
  const ul = el("ul");
  items.forEach((t) => ul.appendChild(el("li", null, t)));
  return ul;
}
function renderDoc(d, pdfUrl) {
  const doc = document.getElementById("resume-doc");
  doc.append(el("h1", null, d.name));
  if (d.headline) doc.append(el("p", "rd-line", d.headline));
  const contact = el("div", "rd-contact");
  [d.place, d.email, d.phone].filter(Boolean).forEach((t) => contact.append(el("span", null, t)));
  if (contact.children.length) doc.append(contact);

  function section(title, nodes) {
    if (!nodes.length) return;
    doc.append(el("h2", null, title));
    nodes.forEach((n) => doc.append(n));
  }
  function item(title, right, sub, details, link) {
    const box = el("div", "rd-item");
    const head = el("div", "rd-head");
    head.append(el("div", null, title));
    if (right) head.append(el("span", null, right));
    box.append(head);
    if (sub) box.append(el("div", "rd-sub", sub));
    const ul = bullets(details);
    if (ul) box.append(ul);
    if (okLink(link)) { const a = el("a", null, link.replace(/^https?:\/\//, "")); a.href = link; a.rel = "noopener"; box.append(a); }
    return box;
  }
  const edu = [];
  if (d.degree || d.college) edu.push(item(d.degree || d.college, d.years, [d.degree ? d.college : "", d.cgpa].filter(Boolean).join(" \u00b7 ")));
  section("Education", edu);
  section("Experience", (d.experience || []).map((x) => item(x.role, x.dates, x.org, x.details)));
  section("Projects", (d.projects || []).map((x) => item(x.title, x.dates, x.sub, x.details, x.link)));
  section("Skills", (d.skills || []).map((x) => { const row = el("div", "rd-skill"); row.append(el("b", null, x.label), el("span", null, x.items)); return row; }));
  section("Hackathons and events", (d.events || []).map((x) => item(x.title, x.date, "", x.details)));

  doc.hidden = false;
  document.getElementById("resume-status").hidden = true;
  const dl = document.querySelector("a[download]");
  if (dl) {
    if (pdfUrl) { dl.href = pdfUrl; dl.target = "_blank"; dl.rel = "noopener"; }
    else { dl.removeAttribute("download"); dl.href = "#"; dl.innerHTML = "Save as PDF &#8595;"; dl.addEventListener("click", (e) => { e.preventDefault(); window.print(); }); }
  }
}
async function tryDoc() {
  try {
    const sb = window.SITE_SB;
    if (!sb) return false;
    const res = await fetch(sb.url + "/rest/v1/site_content?select=key,value&key=in.(resume_json,resume_url)", { headers: { apikey: sb.key } });
    const rows = await res.json();
    const v = {};
    rows.forEach((r) => (v[r.key] = r.value));
    const data = JSON.parse(v.resume_json || "null");
    if (!data || !data.name) return false;
    renderDoc(data, /^https:\/\//.test(v.resume_url || "") ? v.resume_url : "");
    return true;
  } catch (e) { return false; }
}

async function showResume() {
  if (await tryDoc()) return; // a resume written in the admin page replaces the PDF preview
  const pdfjs = await import(PDFJS + "pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
  // use the resume uploaded in the admin page, or the resume.pdf file next to this page
  let source = "resume.pdf";
  try {
    const sb = window.SITE_SB;
    if (sb) {
      const res = await fetch(sb.url + "/rest/v1/site_content?select=value&key=eq.resume_url", { headers: { apikey: sb.key } });
      const rows = await res.json();
      if (rows[0] && /^https:\/\//.test(rows[0].value)) source = rows[0].value;
    }
  } catch (e) {}
  let pdf;
  try { pdf = await pdfjs.getDocument(source).promise; }
  catch (e) { if (source === "resume.pdf") throw e; source = "resume.pdf"; pdf = await pdfjs.getDocument(source).promise; }
  const dl = document.querySelector("a[download]");
  if (dl && source !== "resume.pdf") { dl.href = source; dl.target = "_blank"; dl.rel = "noopener"; }

  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale: 2.5 }); // drawn large, so it stays sharp
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.setAttribute("role", "img");
    // screen readers get the words of the page
    const text = await page.getTextContent();
    canvas.setAttribute("aria-label", text.items.map((item) => item.str).join(" "));
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    pages.appendChild(canvas);
  }
  status.hidden = true;
}

showResume().catch(() => {
  status.innerHTML = 'The preview could not load. <a href="resume.pdf">Open the resume PDF</a>';
});
