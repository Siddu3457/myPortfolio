// ---------- Contact form ----------
// A static site has no server, so Web3Forms (web3forms.com) emails each message.
// This access key is meant to be public: it can only send mail to its owner.
const WEB3FORMS_KEY = "05875e16-feb4-4e53-bef0-7cd4a5ac6fa2";

const contactForm = document.getElementById("contact-form");
const contactStatus = document.getElementById("form-status");

function showStatus(text, kind) {
  contactStatus.textContent = text;
  contactStatus.className = "form-status " + kind;
}

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = contactForm.querySelector(".send");
  const name = document.getElementById("c-name").value;
  button.disabled = true;
  showStatus("Sending...", "");

  try {
    const field = (id) => document.getElementById(id);
    // The message is saved in Supabase (shown in the admin page) and also emailed through Web3Forms.
    // The send counts as done if either one works.
    const sb = window.SITE_SB;
    const saved = sb && !field("c-botcheck").checked
      ? fetch(sb.url + "/rest/v1/messages", {
          method: "POST",
          headers: { apikey: sb.key, "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({ name: field("c-name").value.slice(0, 100), email: field("c-email").value.slice(0, 200), message: field("c-message").value.slice(0, 3000) }),
        }).then((r) => r.ok).catch(() => false)
      : Promise.resolve(false);
    const mailed = (async () => {
    const response = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        from_name: "Sid’s Portfolio",
        subject: "New message from " + name,
        name: name,
        email: document.getElementById("c-email").value,
        message: document.getElementById("c-message").value,
        botcheck: document.getElementById("c-botcheck").checked, // spam trap, people never tick it
      }),
    });
    const data = await response.json();
    return !!data.success;
    })().catch(() => false);
    const [savedOk, mailedOk] = await Promise.all([saved, mailed]);
    if (!savedOk && !mailedOk) throw new Error("not sent");
    contactForm.reset();
    showStatus("Thanks, your message was sent. I will reply by email.", "ok");
  } catch (error) {
    showStatus("Sorry, it did not send. Please try again, or use the email address shown here.", "error");
  }
  button.disabled = false;
});
