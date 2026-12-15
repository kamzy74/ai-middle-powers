// ===== FEEDBACK TAB =====
// No backend: submissions go to an external form service (URL in data/feedback-config.js).
const FEEDBACK_TYPES = [
  { v: "add-source", l: "Add a source" },
  { v: "different-tier", l: "Argue a different tier" },
  { v: "other", l: "Other" }
];
const feedbackConfigured = () => FEEDBACK_FORM_URL && !/^REPLACE_WITH/.test(FEEDBACK_FORM_URL);

// Hook for the future "engagement heat map": feedback counts per country, keyed by COUNTRIES[].name
// (and "EU" for the bloc). Returns {} for now. A later map layer can read it inside fillFor() in js/app.js.
function getFeedbackCounts() { return {}; }

// Builds one feedback form inside `host` (a <form>) and its "what you sent" box `box`. Used on the map page and in the Feedback tab.
function mountFeedback(host, box, pre) {
  const options = COUNTRIES.slice().sort((a, b) => a.label.localeCompare(b.label)).map(c => `<option value="${c.name}">${c.label}</option>`).join("");
  host.innerHTML = `
    <div class="f"><label for="${pre}Country">Country</label>
    <select id="${pre}Country" name="country" required>
      <option value="">Choose a country</option>${options}
      <option value="EU">European Union (bloc)</option>
      <option value="Other / not listed">Other / not listed</option>
    </select></div>
    <div class="f"><label for="${pre}Type">Type</label>
    <select id="${pre}Type" name="type" required>${FEEDBACK_TYPES.map(t => `<option value="${t.v}">${t.l}</option>`).join("")}</select></div>
    <div class="f wide"><label for="${pre}Message">Message</label>
    <textarea id="${pre}Message" name="message" rows="5" maxlength="3000" required placeholder="What should we add or reconsider, and why?"></textarea></div>
    <div class="f"><label for="${pre}Link">Link <span class="opt">(optional)</span></label>
    <input id="${pre}Link" name="link" type="url" placeholder="https://"></div>
    <div class="f"><label for="${pre}Name">Your name <span class="opt">(optional)</span></label>
    <input id="${pre}Name" name="name" type="text" maxlength="120" autocomplete="name"></div>
    <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
    <div class="fbrow wide"><button type="submit">Send feedback</button><span class="fbstatus" role="status" aria-live="polite"></span></div>`;
  const status = host.querySelector(".fbstatus"), send = host.querySelector("button[type=submit]");
  // After a send, echo what was submitted. The link is clickable, but only for http(s) URLs.
  function showSummary(d) {
    const label = { "add-source": "Add a source", "different-tier": "Argue a different tier", "other": "Other" };
    box.replaceChildren();
    const add = (k, v) => { const row = document.createElement("div"); const b = document.createElement("b"); b.textContent = k + ": "; row.append(b, v); box.appendChild(row); };
    const h = document.createElement("h4"); h.textContent = "What you sent"; box.appendChild(h);
    add("Country", d.country); add("Type", label[d.type] || d.type); add("Message", d.message);
    if (d.link) {
      if (/^https?:\/\//i.test(d.link)) { const a = document.createElement("a"); a.href = d.link; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = d.link; add("Link", a); }
      else add("Link", d.link);
    }
    if (d.name) add("Name", d.name);
    box.hidden = false;
  }
  host.onsubmit = async e => {
    e.preventDefault();
    if (!feedbackConfigured()) { status.textContent = "Feedback is not open yet. Please check back soon."; return; }
    const data = Object.fromEntries(new FormData(host).entries());
    if (data._gotcha) return;               // honeypot: bots fill the hidden field
    delete data._gotcha;
    send.disabled = true; status.textContent = "Sending…";
    try {
      const r = await fetch(FEEDBACK_FORM_URL, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(data) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      showSummary(data);
      host.reset(); status.textContent = "Thank you. Your feedback was sent to the team.";
    } catch (err) {
      status.textContent = "Sorry, that did not send. Please try again later.";
    }
    send.disabled = false;
  };
}
mountFeedback(document.getElementById("feedbackForm"), document.getElementById("fbSummary"), "fb");
mountFeedback(document.getElementById("mapFeedbackForm"), document.getElementById("mapFbSummary"), "mfb");
