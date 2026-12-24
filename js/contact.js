// ---------- Contact form ----------
// A static site has no server, so the form opens the visitor's email app with the
// message filled in. Set CONTACT_EMAIL to your own address.
const CONTACT_EMAIL = "kandulasiddhartha777@gmail.com";

document.getElementById("contact-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.getElementById("c-name").value;
  const email = document.getElementById("c-email").value;
  const message = document.getElementById("c-message").value;

  const subject = encodeURIComponent("Portfolio message from " + name);
  const body = encodeURIComponent(message + "\n\n" + name + " (" + email + ")");
  window.location.href = "mailto:" + CONTACT_EMAIL + "?subject=" + subject + "&body=" + body;
});
