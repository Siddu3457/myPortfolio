// ---------- Search ----------
// Looks through section titles, projects, skills, hackathons and education.
const searchBox = document.getElementById("search");
const searchInput = document.getElementById("search-input");
const searchResults = document.getElementById("search-results");

function searchItems() {
  const items = [];
  const add = (selector, type, title) => {
    document.querySelectorAll(selector).forEach((el) => {
      const name = title(el);
      if (name) items.push({ el, type, name: name.trim(), text: el.textContent.toLowerCase(), keys: el.dataset.search || "" });
    });
  };
  add("main section[id]", "Section", (el) => el.id === "contact" ? "Contact and resume" : el.querySelector("h2")?.textContent);
  add(".project", "Project", (el) => el.querySelector("h3")?.textContent);
  add(".skill", "Skill", (el) => el.textContent);
  add(".event", "Hackathon", (el) => el.querySelector("h3")?.textContent);
  add(".edu-row", "Education", (el) => el.querySelector("h3")?.textContent);
  add(".stat-card", "Activity", (el) => el.querySelector("h3")?.textContent);
  return items;
}

function goTo(item) {
  closeSearch();
  if (item.type === "Project") document.querySelector('.filter[data-filter="all"]')?.click();
  if (item.type === "Skill") item.el.click();
  if (item.type === "Hackathon" && item.el.hidden) showAllEvents(true);
  item.el.scrollIntoView({ behavior: "smooth", block: item.type === "Section" ? "start" : "center" });
  item.el.classList.add("search-hit");
  setTimeout(() => item.el.classList.remove("search-hit"), 1800);
}

function showResults() {
  const q = searchInput.value.trim().toLowerCase();
  let found = searchItems().filter((item) =>
    q ? item.name.toLowerCase().includes(q) || item.keys.includes(q) || (item.type !== "Section" && item.text.includes(q)) : item.type === "Section"
  );
  // a match in the name comes first
  found.sort((a, b) => b.name.toLowerCase().includes(q) - a.name.toLowerCase().includes(q));
  searchResults.innerHTML = "";
  if (!found.length) {
    const li = document.createElement("li");
    li.className = "none";
    li.textContent = "Nothing found.";
    searchResults.appendChild(li);
  }
  found.slice(0, 8).forEach((item) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    const name = document.createElement("span");
    name.textContent = item.name;
    const type = document.createElement("small");
    type.textContent = item.type;
    button.append(name, type);
    button.addEventListener("click", () => goTo(item));
    li.appendChild(button);
    searchResults.appendChild(li);
  });
}

// While the search is open, the page behind it can't be tabbed into.
function lockPage(locked) {
  document.querySelectorAll("body > header, body > main, body > footer, body > .skip-link, body > .to-top")
    .forEach((el) => { el.inert = locked; });
}

let beforeSearch = null; // where the keyboard was, to return to it
function openSearch() {
  if (searchBox.hidden) beforeSearch = document.activeElement;
  searchBox.hidden = false;
  lockPage(true);
  searchInput.value = "";
  showResults();
  searchInput.focus();
}
function closeSearch() {
  if (searchBox.hidden) return;
  searchBox.hidden = true;
  lockPage(false);
  const back = beforeSearch && beforeSearch !== document.body ? beforeSearch : document.getElementById("search-open");
  back.focus({ preventScroll: true });
}

document.getElementById("search-open").addEventListener("click", openSearch);
searchInput.addEventListener("input", showResults);
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    searchResults.querySelector("button")?.click();
  }
});
searchBox.addEventListener("click", (event) => { if (event.target === searchBox) closeSearch(); });
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch();
  } else if (event.key === "Escape") {
    closeSearch();
  }
});