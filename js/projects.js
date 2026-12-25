// Project filter tabs: show only the projects whose data-category matches the clicked tab.
// "projects" is a live list, so cards added later by cms.js are included.
const filterButtons = document.querySelectorAll(".filter");
const projects = document.getElementsByClassName("project");

function applyFilter() {
  const active = document.querySelector(".filter.active");
  const wanted = active ? active.dataset.filter : "all";
  [...projects].forEach((project) => {
    project.hidden = wanted !== "all" && project.dataset.category !== wanted;
  });
}
window.refreshProjects = applyFilter;

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    filterButtons.forEach((b) => {
      b.classList.toggle("active", b === button);
      b.setAttribute("aria-pressed", b === button);
    });
    applyFilter();
  });
});
filterButtons.forEach((b) => b.setAttribute("aria-pressed", b.classList.contains("active")));
