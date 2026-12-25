// Skills: each card shows which projects use the skill you pick, with links.
function initSkills() {
  document.querySelectorAll(".skill-group").forEach((group) => {
    const buttons = group.querySelectorAll(".skill");
    const used = group.querySelector(".skill-used");
    const hasSkill = (project, name) =>
      [...project.querySelectorAll(".tags li")].some((li) => li.textContent.trim().toLowerCase() === name.toLowerCase());

    function pick(button) {
      const skill = button.textContent.trim();
      buttons.forEach((b) => {
        b.classList.toggle("active", b === button);
        b.setAttribute("aria-pressed", b === button);
      });

      const matches = [...projects].filter((project) => hasSkill(project, skill));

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

    buttons.forEach((button) => {
      button.onclick = () => pick(button);
      // a skill no project uses yet is a plain label, not a button
      button.disabled = ![...projects].some((project) => hasSkill(project, button.textContent.trim()));
    });
    const first = [...buttons].find((button) => !button.disabled);
    if (first) pick(first); // show one skill when the page opens
  });
}
window.refreshSkills = initSkills;
initSkills();
