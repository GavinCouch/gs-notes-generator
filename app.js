const $ = selector => document.querySelector(selector);
const forms = { notes: $("#notesForm"), emails: $("#emailsForm") };
const historyEntries = [];
const edits = { notes: {}, emails: {} };
let page, preview, toastTimer;

function read(key) {
  try { return localStorage.getItem(key) || ""; }
  catch { return ""; }
}
function remember(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch { /* A private browser can still keep the current draft in memory. */ }
}
const profile = {
  notes: read("gs_notes_initials").slice(0, 6),
  emails: read("gs_emails_ara").slice(0, 60)
};
function showProfile() {
  const avatar = $("#avatar");
  avatar.textContent = profile.notes.trim().slice(0, 2).toUpperCase();
  if (!avatar.textContent) avatar.innerHTML = icon("user-round");
  $("#agentLabel").textContent = profile.emails.trim().split(/\s+/)[0] || "Agent";
  remember("gs_notes_initials", profile.notes.trim().toUpperCase());
  remember("gs_emails_ara", profile.emails.trim());
}

function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("#theme").innerHTML = icon(dark ? "sun" : "moon");
  $("#theme").title = `Switch to ${dark ? "light" : "dark"} mode`;
  $("#theme").setAttribute("aria-label", $("#theme").title);
}
$("#theme").onclick = () => {
  setTheme(document.documentElement.dataset.theme !== "dark");
  remember("squad_theme", document.documentElement.dataset.theme);
};

function renderIcons(root) {
  root.querySelectorAll("[data-icon]").forEach(el => { el.outerHTML = icon(el.dataset.icon); });
}
function initForm(name) {
  const form = forms[name];
  form.innerHTML = name === "notes" ? notesMarkup() : emailMarkup();
}
function dismissToast() {
  clearTimeout(toastTimer);
  $("#toast").hidden = true;
  $("#toast button").onclick = null;
}
function message(text, undo) {
  dismissToast();
  $("#toast span").textContent = text;
  $("#toast button").hidden = !undo;
  $("#toast button").onclick = () => { undo(); dismissToast(); };
  $("#toast").hidden = false;
  toastTimer = setTimeout(dismissToast, undo ? 6500 : 2300);
}

function refresh() {
  if (page === "history") return;
  const email = page === "emails";
  const data = activeData(forms[page]);
  const draft = email ? buildEmail({ ...data, agent: profile.emails }) :
    buildNote({ ...data, initials: profile.notes });
  draft.title = email ? templates.find(([key]) => key === data.template)[1] : devices[data.device].label + " service note";
  if (!email) {
    const n = forms.notes.querySelectorAll("[data-service]:checked:enabled").length;
    $("#selectedCount").textContent = n + " selected";
    $("#empty span").textContent = data.hardware ? "Choose a component or enter a part." : "Select a service to get started.";
  }
  // Keep manual edits when navigating. Only regenerate if the source text changes.
  const saved = edits[page][draft.title];
  if (saved && (saved.source.body !== draft.body || saved.source.subject !== draft.subject)) {
    delete edits[page][draft.title];
  }
  const manual = edits[page][draft.title];
  preview = { ...draft, ...manual?.text };
  const { body, subject } = preview;
  $(".live").textContent = manual ? "Edited" : "Live";
  $(".live").classList.toggle("edited", !!manual);
  $("#subject").textContent = subject || "";
  $("#output").textContent = body;
  $("#output").hidden = !body;
  $("#empty").hidden = !!body;
  $("#jump").classList.toggle("has-content", !!body);
  $("#edit").disabled = !body;
  $("#error").hidden = true;
  const words = body.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
  const chars = Array.from(body).length;
  $("#count").textContent = `${words} ${words === 1 ? "word" : "words"} · ${chars} ${chars === 1 ? "character" : "characters"}`;
  $("#count").classList.toggle("warning", !email && words > 500);
}

function navigate() {
  document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
  page = location.hash === "#emails" ? "emails" : location.hash === "#history" ? "history" : "notes";
  dismissToast();
  const history = page === "history";
  const email = page === "emails";
  document.querySelectorAll("nav a").forEach(link => {
    if (link.hash === "#" + page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  $("h1").textContent = history ? "History" : email ? "Emails" : "Service notes";
  document.title = $("h1").textContent + " · SquadNotes";
  $("#workspace").hidden = history;
  $("#history").hidden = !history;
  $("#reset").hidden = history;
  $("#clearHistory").hidden = !history;
  if (history) renderHistory();
  else {
    forms.notes.hidden = email;
    forms.emails.hidden = !email;
    $("#subjectRow").hidden = !email;
    $("#previewTitle").textContent = email ? "Email preview" : "Note preview";
    $("#jump span").textContent = email ? "View email" : "View note";
    $("#copy span").textContent = email ? "Copy body" : "Copy note";
    $("#signatureLabel").textContent = email ? "Agent name" : "Agent initials";
    $("#signature").maxLength = email ? 60 : 6;
    $("#signature").placeholder = email ? "Your name" : "e.g. JD";
    $("#signature").value = profile[page];
    refresh();
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", navigate);

$("#signature").oninput = event => {
  profile[page] = event.target.value;
  showProfile();
  refresh();
};
$("#profile").onclick = () => {
  $("#agentName").value = profile.emails;
  $("#initials").value = profile.notes;
  $("#profileDialog").showModal();
};
$("#profileDialog form").onsubmit = () => {
  profile.emails = $("#agentName").value.trim();
  profile.notes = $("#initials").value.trim().toUpperCase();
  showProfile();
  if (page !== "history") $("#signature").value = profile[page];
  refresh();
};
document.querySelectorAll("[data-close]").forEach(btn => {
  btn.onclick = () => btn.closest("dialog").close();
});

for (const form of Object.values(forms)) {
  form.onsubmit = event => event.preventDefault();
  form.oninput = () => { dismissToast(); refresh(); };
}
forms.emails.onclick = event => {
  if (event.target.closest("#addDevice")) {
    $("#items").insertAdjacentHTML("beforeend", overnightFields());
    renderIcons($("#items"));
    $("#items").lastElementChild.querySelector("input").focus();
  } else if (event.target.closest(".remove")) {
    event.target.closest(".overnight").remove();
    refresh();
  }
};
$("#reset").onclick = () => {
  const form = forms[page];
  const prior = document.createDocumentFragment();
  prior.append(...form.childNodes);
  const manual = edits[page];
  edits[page] = {};
  initForm(page);
  refresh();
  message("Form reset", () => {
    form.replaceChildren(prior);
    edits[page] = manual;
    refresh();
  });
};

function ready() {
  if (!forms[page].reportValidity()) return false;
  if (!preview.error) return true;
  $("#error").textContent = preview.error;
  $("#error").hidden = false;
  if (preview.error.startsWith("Enter your ")) $("#signature").focus();
  $("#error").scrollIntoView({ block: "nearest" });
  return false;
}

$("#edit").onclick = () => {
  if (!ready()) return;
  const email = page === "emails";
  $("#editorHeading").textContent = email ? "Edit email" : "Edit note";
  $("#subjectEditor").hidden = !email;
  $("#editSubject").value = preview.subject || "";
  $("#editBody").value = preview.body;
  $("#editHint").textContent = "Changing the form will replace your edits.";
  $("#editor").showModal();
  $("#editBody").focus();
};
$("#applyEdits").onclick = () => {
  const subject = page === "emails" ? $("#editSubject").value.trim() : undefined;
  const body = $("#editBody").value.trim();
  if (!body || (page === "emails" && !subject)) {
    $("#editHint").textContent = "Fill in all fields before applying changes.";
    return;
  }
  const source = edits[page][preview.title]?.source || preview;
  edits[page][preview.title] = { source, text: { subject, body } };
  $("#editor").close();
  refresh();
};

async function copy(text, label, entry) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // HTTP and embedded browsers may not expose clipboard access.
    const field = document.createElement("textarea");
    field.value = text;
    field.className = "clipboard";
    document.body.append(field);
    field.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { /* Manual copy below. */ }
    if (!ok) {
      field.className = "";
      const dialog = document.createElement("dialog");
      dialog.innerHTML = '<h2>Copy manually</h2><p>Use your browser’s Copy command on the selected text.</p><form method="dialog"><button class="primary">Done</button></form>';
      dialog.querySelector("form").before(field);
      dialog.onclose = () => dialog.remove();
      document.body.append(dialog);
      dialog.showModal();
      field.rows = 8;
      field.select();
      return;
    }
    field.remove();
  }
  if (entry) {
    const duplicate = historyEntries.findIndex(item =>
      item.body === entry.body && item.subject === entry.subject && item.title === entry.title);
    if (duplicate !== -1) historyEntries.splice(duplicate, 1);
    historyEntries.unshift({ ...entry, date: new Date() });
    if (historyEntries.length > 30) historyEntries.pop();
    if (page === "history") renderHistory();
  }
  message(label + " copied");
}
$("#copy").onclick = () => {
  if (ready()) copy(preview.body, page === "emails" ? "Body" : "Note", preview);
};
$("#copySubject").onclick = () => copy(preview.subject, "Subject");

function renderHistory() {
  const history = $("#history");
  $("#clearHistory").disabled = !historyEntries.length;
  history.innerHTML = historyEntries.length ?
    '<p class="muted">Up to 30 recent notes and emails in this tab. Reloading clears this list.</p>' :
    `<div class="panel blank-history">${icon("history")}<h2>No copies yet</h2><p>Notes and emails you copy stay here until you reload or close this tab.</p><a class="secondary" href="#notes">Create a note</a></div>`;
  for (const entry of historyEntries) {
    const panel = document.createElement("article");
    panel.className = "panel";
    panel.innerHTML = `<div class="section-head"><h2>${icon(entry.subject ? "mail" : "file-text")}<span></span></h2>
      <button class="icon-button" aria-label="Remove from history">${icon("trash-2")}</button></div>
      <time></time><strong></strong><p></p><div class="actions"><button class="secondary">${icon("copy")}${entry.subject ? "Copy body" : "Copy note"}</button></div>`;
    panel.querySelector("h2 span").textContent = entry.title;
    panel.querySelector("time").textContent = entry.date.toLocaleString();
    panel.querySelector("strong").textContent = entry.subject || "";
    panel.querySelector("p").textContent = entry.body;
    panel.querySelector(".icon-button").onclick = () => {
      historyEntries.splice(historyEntries.indexOf(entry), 1);
      renderHistory();
    };
    const actions = panel.querySelector(".actions");
    actions.firstElementChild.onclick = () => copy(entry.body, entry.subject ? "Body" : "Note", entry);
    if (entry.subject) {
      const subjectBtn = document.createElement("button");
      subjectBtn.className = "secondary";
      subjectBtn.textContent = "Copy subject";
      subjectBtn.onclick = () => copy(entry.subject, "Subject");
      actions.append(subjectBtn);
    }
    history.append(panel);
  }
}
$("#clearHistory").onclick = () => {
  historyEntries.length = 0;
  renderHistory();
};

$("#jump").onclick = () => {
  $("#preview").scrollIntoView({ block: "start" });
  $("#copy").focus({ preventScroll: true });
};
new IntersectionObserver(([entry]) => { $("#jump").hidden = entry.isIntersecting; }).observe($("#preview"));

initForm("notes");
initForm("emails");
renderIcons(document);
setTheme(read("squad_theme") !== "light");
showProfile();
navigate();
