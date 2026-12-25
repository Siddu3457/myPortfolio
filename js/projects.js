// Project filter tabs: show only the projects whose data-category matches the clicked tab.
const filterButtons = document.querySelectorAll(".filter");
const projects = document.querySelectorAll(".project");

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const wanted = button.dataset.filter;

    filterButtons.forEach((b) => {
      b.classList.toggle("active", b === button);
      b.setAttribute("aria-pressed", b === button);
    });
    projects.forEach((project) => {
      project.hidden = wanted !== "all" && project.dataset.category !== wanted;
    });
  });
});
filterButtons.forEach((b) => b.setAttribute("aria-pressed", b.classList.contains("active")));
