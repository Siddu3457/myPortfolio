// ---------- Certificate viewer ----------
// Clicking a certificate picture shows it large, without leaving the page.
(function () {
  const viewer = document.getElementById("viewer");
  if (!viewer || typeof viewer.showModal !== "function") return; // old browsers just open the file

  document.querySelectorAll(".event-image[data-large]").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return; // "open in new tab" still works
      event.preventDefault();
      const picture = document.getElementById("viewer-img");
      picture.src = link.dataset.large;
      picture.alt = link.querySelector("img").alt;
      document.getElementById("viewer-file").href = link.href;
      viewer.showModal();
    });
  });

  // a click on the dark area around the certificate closes it
  viewer.addEventListener("click", (event) => { if (event.target === viewer) viewer.close(); });
})();
