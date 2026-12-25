// ---------- Hackathons: show three cards, the button shows the rest ----------
const eventCards = document.getElementsByClassName("event"); // live list
const showAllButton = document.getElementById("events-toggle");

function showAllEvents(all) {
  [...eventCards].forEach((card, i) => { card.hidden = !all && i >= 3; });
  showAllButton.textContent = all ? "Show less" : "Show all " + eventCards.length;
  showAllButton.setAttribute("aria-expanded", all);
}

function refreshEvents() {
  if (eventCards.length > 3) {
    showAllButton.hidden = false;
    showAllEvents(showAllButton.getAttribute("aria-expanded") === "true");
  } else {
    showAllButton.hidden = true;
    [...eventCards].forEach((card) => { card.hidden = false; });
  }
}
window.refreshEvents = refreshEvents;

showAllButton.addEventListener("click", () => showAllEvents(showAllButton.getAttribute("aria-expanded") !== "true"));
refreshEvents();
if (eventCards.length > 3) showAllEvents(false);
