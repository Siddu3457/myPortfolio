// ---------- Menu on small screens ----------
const navbar = document.querySelector(".navbar");
const menuToggle = document.getElementById("menu-toggle");
function setMenu(open) {
  navbar.classList.toggle("menu-open", open);
  menuToggle.setAttribute("aria-expanded", open);
}
menuToggle.addEventListener("click", () => setMenu(!navbar.classList.contains("menu-open")));
navbar.querySelectorAll("nav a").forEach((link) => link.addEventListener("click", () => setMenu(false)));
// Escape or a click outside closes the menu
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navbar.classList.contains("menu-open")) {
    setMenu(false);
    menuToggle.focus();
  }
});
document.addEventListener("click", (event) => { if (!navbar.contains(event.target)) setMenu(false); });
