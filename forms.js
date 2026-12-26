// Markup here comes from the service catalog. Draft text is read from form controls.
const devices = {
  pc: { label: "PC", systems: ["Windows 11", "Windows 10", "Linux"], parts: ["SSD", "hard drive", "RAM", "CPU", "motherboard", "graphics card", "power supply", "CPU cooler", "case", "wiring", "battery", "display", "keyboard"] },
  mac: { label: "Mac", systems: ["macOS"], parts: ["battery", "display", "keyboard", "trackpad", "logic board", "SSD", "RAM", "fan"] },
  iphone: { label: "iPhone", systems: ["iOS"], parts: ["display", "battery", "back glass", "rear camera", "TrueDepth system", "rear system", "mid system", "charging port"] },
  ipad: { label: "iPad", systems: ["iPadOS"], parts: ["display", "battery", "back glass", "rear camera", "front camera", "charging port"] }
};

const icon = name => `<svg class="icon" aria-hidden="true"><use href="assets/icons.svg#${name}"></use></svg>`;
const field = (label, name, placeholder = "", type = "text") =>
  `<label>${label}<input type="${type}" name="${name}" placeholder="${placeholder}"></label>`;
const select = (label, name, choices) =>
  `<label>${label}<select name="${name}">${Object.entries(choices).map(([key, text]) =>
    `<option value="${key}">${text}</option>`).join("")}</select></label>`;
const check = (name, label) =>
  `<label class="check"><input type="checkbox" name="${name}">${label}</label>`;
const pair = (a, b) => `<div class="pair">${a}${b}</div>`;
const when = (condition, content, css = "") =>
  `<fieldset hidden disabled data-if="${condition}" class="${css}">${content}</fieldset>`;
const quantity = (label, amount, unit) => `<div class="quantity">
  <label>${label}<input type="number" name="${amount}" min="0" step="any" placeholder="0"></label>
  <select name="${unit}" aria-label="${label} unit"><option>GB</option><option>MB</option><option>TB</option></select></div>`;

function hardwareFields(device) {
  const types = { parts: "Components", whole: "Whole unit replacement" };
  if (device === "pc") Object.assign(types, { build: "Custom build", reassemble: "Reassembly" });
  const parts = devices[device].parts;
  const choices = parts.map((part, i) => `<label class="chip">
    <input type="checkbox" name="component${i}"><span>${part}</span></label>`).join("");
  const actions = parts.map((part, i) => when("component" + i,
    select(part[0].toUpperCase() + part.slice(1), "action" + i, { replace: "Replaced", install: "Installed", repair: "Repaired" }), "part-action")).join("");
  return pair(select("Repair type", "repairType", types), select("Outcome", "repairStatus", { done: "Completed", failed: "Unsuccessful" })) +
    when("repairType=parts", `<div class="chips">${choices}</div>${actions}` +
      field("Other parts replaced", "otherParts", "Separate parts with commas")) +
    when("repairStatus=failed", field("Reason", "repairReason", "e.g. The part was unavailable."));
}

function servicesFor(device) {
  const systems = devices[device].systems;
  const osChoices = Object.fromEntries(systems.map(os => [os, os]));
  const mobile = device === "iphone" || device === "ipad";
  const services = [
    ["diagnostics", "Diagnostics", "activity",
      select("Test result", "result", { ran: "Tests run", passed: "Passed", failed: "Failed" }) +
      when("result=failed", field("Affected parts", "issues", "Separate parts with commas") +
        select("Next step", "followup", { none: "No follow-up recorded", recommend: "Recommend replacement", passed: "Passed after service", failed: "Failed after service" }))],
    ["hardware", "Hardware repair", "wrench", hardwareFields(device)],
    ["software", mobile ? "App installation" : "Software install", "blocks",
      field("Apps installed", "apps", "Separate apps with commas")],
    ["malware", "Malware removal", "shield-check",
      pair(field("Traces removed", "traces", "0", "number"), field("Malicious policies removed", "policies", "0", "number"))],
    ["backup", "Data backup", "database",
      pair(select("Backup status", "backupStatus", { done: "Completed", failed: "Unsuccessful" }),
        field("Destination", "destination", "e.g. external drive")) +
      when("backupStatus=done", quantity("Data transferred", "amount", "unit")) +
      when("backupStatus=failed", field("Reason", "backupReason", "e.g. The drive was unreadable."))],
    ["tuneup", "System tune-up", "gauge",
      quantity("Temporary files removed", "tempSize", "tempUnit") +
      check("optimized", "Optimized system settings") + check("bloatware", "Removed unwanted preinstalled apps")],
    ["os", "OS installation", "monitor-down",
      pair(select("Operating system", "system", systems.length > 1 ? { "": "Not specified", ...osChoices } : osChoices),
        select("Installation", "files", { standard: "Standard", kept: "Personal files kept", clean: "Clean install" }))],
    ["setup", "Device setup", "settings-2", ""],
    ["updates", "System updates", "refresh-cw", device === "pc" ?
      select("Updates installed", "updateType", { system: "System only", drivers: "Drivers only", both: "System and drivers" }) : ""],
    ["antivirus", "Antivirus", "shield-plus",
      pair(field("Antivirus software", "product", "e.g. Webroot"), select("Action", "avAction", { installed: "Installed", activated: "Activated", both: "Installed and activated" }))]
  ];
  return services.filter(([id]) => !mobile || !["malware", "tuneup", "antivirus"].includes(id));
}

function serviceGrid(device) {
  const services = servicesFor(device);
  const rows = [];
  for (let i = 0; i < services.length; i += 2) {
    const row = services.slice(i, i + 2);
    const buttons = row.map(([id, title, symbol]) =>
      `<label class="service">
        <input type="checkbox" name="${id}" data-service>
        <span class="tile-icon">${icon(symbol)}</span>${title}
        <span class="toggle">${icon("plus")}${icon("check")}</span>
      </label>`);
    const fields = row.map(([id, title,, content]) =>
      content ? when(id, `<h3>${title}</h3>${content}`, "details") : "");
    rows.push(...buttons, ...fields);
  }
  return `<div class="services">${rows.join("")}</div>`;
}

function notesMarkup() {
  const tiles = Object.entries(devices).map(([key, { label }]) =>
    `<label class="device">
      <input type="radio" name="device" value="${key}" ${key === "pc" ? "checked" : ""}>
      <span class="selected">${icon("check")}</span>
      <img src="assets/${key}.svg" alt="">${label}
    </label>`).join("");
  return `<section class="panel">
      <h2 id="deviceHeading">Device type</h2>
      <div class="devices" role="radiogroup" aria-labelledby="deviceHeading">${tiles}</div>
    </section>
    <section class="panel">
      <div class="section-head"><h2>Services performed</h2><span id="selectedCount">0 selected</span></div>
      ${Object.keys(devices).map(id => when("device=" + id, serviceGrid(id), "device-services")).join("")}
    </section>
    ${Object.keys(devices).map(id => when("device=" + id, `
      <h2><label for="comments-${id}">Additional notes</label></h2>
      <textarea id="comments-${id}" name="extra" rows="3" placeholder="Add any other work, recommendations or next steps…"></textarea>
      ${check("recycled", "Recycled the device at the customer’s request")}`, "panel")).join("")}`;
}

const templates = [
  ["pickup", "Ready for pickup", "package-check"],
  ["partfailed", "Part replacement", "wrench"],
  ["bitlocker", "BitLocker recovery", "key-round"],
  ["closing", "Closing recap", "moon"]
];

function overnightFields() {
  return `<div class="overnight">
    ${pair(field("Customer", "itemName", "Name"), field("Work order", "itemWO", "Number"))}
    ${field("Status", "itemStatus", "Work remaining or next steps")}
    <button type="button" class="remove"><i data-icon="x"></i>Remove device</button>
  </div>`;
}

function emailMarkup() {
  const cards = templates.map(([id, label, symbol]) =>
    `<label class="service"><input type="radio" name="template" value="${id}" ${id === "pickup" ? "checked" : ""}>
      <span class="tile-icon">${icon(symbol)}</span>${label}
      <span class="selected">${icon("check")}</span></label>`);
  return `<section class="panel">
    <h2 id="emailHeading">Email template</h2>
    <div class="services" role="radiogroup" aria-labelledby="emailHeading">${cards.join("")}</div>
    </section>
    ${when("template!=closing", `<h2>Customer details</h2>
      ${pair(field("First name", "customer", "Optional"), field("Device", "device", "e.g. MacBook Pro"))}
      ${when("template=pickup", select("Phone contact", "reason", {none: "Don’t mention a call", unable: "Couldn’t reach customer", late: "Too late to call"}))}
      ${when("template=partfailed", field("Part to replace", "part", "e.g. battery"))}
      ${templates.filter(([id]) => id !== "closing").map(([id]) => when("template=" + id,
        '<label>Additional message<textarea name="extra" rows="4" placeholder="Include any other details for the customer…"></textarea></label>')).join("")}`, "panel")}
    ${when("template=closing", `<h2>Overnight devices</h2>
      ${field("iPhone repairs today", "count", "Optional", "number")}
      <div id="items"></div>
      <button type="button" id="addDevice" class="secondary">${icon("plus")}Add device</button>`, "panel")}
  `;
}

// Device and service groups are disabled as well as hidden. FormData then omits
// their values even when switching back and forth between unfinished drafts.
function activeData(form) {
  for (const group of form.querySelectorAll("[data-if]")) {
    const [key, operator, value] = group.dataset.if.split(/(!?=)/);
    const scope = group.parentElement.closest(".device-services") || form;
    const input = scope.querySelector(`[name="${key}"]:checked`) || scope.querySelector(`[name="${key}"]`);
    const active = !operator ? input.checked : operator === "=" ? input.value === value : input.value !== value;
    if (group.hidden === active) group.disabled = group.hidden = !active;
  }
  const fields = new FormData(form);
  const data = Object.fromEntries(fields);
  if (data.template === "closing") {
    const orders = fields.getAll("itemWO");
    const statuses = fields.getAll("itemStatus");
    data.items = fields.getAll("itemName").map((name, i) => ({ name, wo: orders[i], status: statuses[i] }));
  } else if (data.hardware && data.repairType === "parts") {
    data.parts = devices[data.device].parts.flatMap((name, i) =>
      data["component" + i] ? [{ name, action: data["action" + i] }] : []);
  }
  return data;
}
