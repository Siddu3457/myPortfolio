// ---------- Hackathons: show three cards, the button shows the rest ----------
const eventCards = document.querySelectorAll(".event");
const showAllButton = document.getElementById("events-toggle");

function showAllEvents(all) {
  eventCards.forEach((card, i) => { card.hidden = !all && i >= 3; });
  showAllButton.textContent = all ? "Show less" : "Show all " + eventCards.length;
  showAllButton.setAttribute("aria-expanded", all);
}

if (eventCards.length > 3) {
  showAllButton.hidden = false;
  showAllButton.addEventListener("click", () => showAllEvents(showAllButton.getAttribute("aria-expanded") !== "true"));
  showAllEvents(false);
}
