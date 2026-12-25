// ---------- Certificate viewer ----------
// Clicking a certificate picture shows it large, without leaving the page.
// One listener on the document, so cards added later by cms.js work too.
(function () {
  const viewer = document.getElementById("viewer");
  if (!viewer || typeof viewer.showModal !== "function") return; // old browsers just open the file

  document.addEventListener("click", (event) => {
    const link = event.target.closest(".event-image[data-large]");
    if (!link) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey) return; // "open in new tab" still works
    event.preventDefault();
    const picture = document.getElementById("viewer-img");
    picture.src = link.dataset.large;
    picture.alt = link.querySelector("img").alt;
    document.getElementById("viewer-file").href = link.href;
    viewer.showModal();
  });

  // a click on the dark area around the certificate closes it
  viewer.addEventListener("click", (event) => { if (event.target === viewer) viewer.close(); });
})();
