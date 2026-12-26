const test = require("node:test");
const assert = require("node:assert/strict");
const { buildNote } = require("../notes.js");

function expectNote(data, body) {
  const note = buildNote({ device: "pc", initials: " qa ", ...data });
  assert.deepEqual(note, { body: body + " – QA", error: "" });
}

test("a repair summary puts diagnostics and backup first and retesting after service", () => {
  expectNote({
    diagnostics: true, result: "failed", issues: "SSD, the battery", followup: "passed",
    backup: true, backupStatus: "done", amount: "12.50", unit: "GB", destination: " external drive ",
    hardware: true, repairType: "parts", repairStatus: "done",
    parts: [{ name: "SSD", action: "replace" }, { name: "battery", action: "replace" }],
    os: true, system: "Windows 11", files: "clean", setup: true,
    software: true, apps: "Firefox, Zoom, firefox, ", updates: true, updateType: "both",
    extra: "  Customer tested the laptop.  "
  }, [
    "Diagnostics found a problem with the SSD and the battery.",
    "Backed up 12.5 GB of data to external drive.",
    "Replaced the SSD and the battery.",
    "Performed a clean installation of Windows 11.",
    "Set up the PC.",
    "Installed Firefox and Zoom.",
    "Updated the operating system and device drivers.",
    "The PC passed all tests after service.",
    "Customer tested the laptop."
  ].join(" "));
});

test("an antivirus listed with other apps is only installed once", () => {
  expectNote({
    software: true, apps: "Firefox, Webroot", antivirus: true, product: "Webroot", avAction: "both"
  }, "Installed Firefox and Webroot. Activated Webroot.");
});

test("hardware work groups components by action and avoids duplicate replacements", () => {
  expectNote({
    hardware: true, repairType: "parts", repairStatus: "done",
    parts: [
      { name: "battery", action: "replace" },
      { name: "RAM", action: "install" },
      { name: "keyboard", action: "repair" }
    ],
    otherParts: "battery, the charging port, Charging port, the charging port."
  }, "Installed RAM. Replaced the battery and the charging port. Repaired the keyboard.");
});

test("failed services give reasons without claiming a successful transfer or repair", () => {
  expectNote({
    diagnostics: true, result: "failed", followup: "failed",
    backup: true, backupStatus: "failed", backupReason: "Drive unreadable.",
    hardware: true, repairType: "parts", repairStatus: "failed",
    parts: [{ name: "SSD", action: "replace" }], repairReason: "Part unavailable"
  }, "The PC failed diagnostic testing. Could not back up the data. Drive unreadable. " +
    "Could not replace the SSD. Part unavailable. The PC still failed testing after service.");
});

test("custom PC work does not require a component list", () => {
  const pc = { hardware: true, repairType: "build", repairStatus: "done" };
  expectNote({ ...pc, setup: true }, "Built a custom PC. Set up the PC.");
  expectNote({ ...pc, repairStatus: "failed" }, "Could not complete the custom PC build.");
  expectNote({ ...pc, repairType: "reassemble" }, "Reassembled the customer’s PC.");
});

test("iPhone repairs do not imply diagnostics or extra component work", () => {
  const phone = { device: "iphone", hardware: true, repairStatus: "done" };
  expectNote({
    ...phone, repairType: "parts",
    parts: [{ name: "display", action: "replace" }, { name: "battery", action: "replace" }]
  }, "Replaced the display and the battery.");
  expectNote({ ...phone, repairType: "whole" }, "Replaced the iPhone.");
  expectNote({ ...phone, repairType: "whole", diagnostics: true, result: "passed" },
    "The iPhone passed all diagnostic tests. Replaced the iPhone.");
});

test("diagnostics and installation only report explicitly chosen outcomes", () => {
  const mac = { device: "mac", diagnostics: true, result: "ran", os: true, system: "macOS" };
  expectNote(mac, "Ran diagnostics on the Mac. Installed macOS.");
  expectNote({ ...mac, files: "kept" }, "Ran diagnostics on the Mac. Installed macOS and kept personal files.");
  expectNote({ diagnostics: true, result: "failed", followup: "recommend" },
    "The PC failed diagnostic testing. Recommended replacing the affected hardware.");
});

test("unselected services do not generate text or validation errors from stale fields", () => {
  expectNote({
    setup: true, diagnostics: false, result: "failed", followup: "passed",
    hardware: false, otherParts: "battery", backup: false, amount: "-1",
    malware: false, traces: "-2", tuneup: false, optimized: true, software: false, apps: "Zoom"
  }, "Set up the PC.");
});

test("optional details distinguish work performed from specific outcomes", () => {
  expectNote({ backup: true, backupStatus: "done", malware: true, traces: "0", tuneup: true, software: true },
    "Backed up the data. Ran a malware removal scan. Performed a system tune-up. Installed the requested software.");
  expectNote({
    malware: true, traces: "1", policies: "2", tuneup: true, tempSize: "250", tempUnit: "MB",
    antivirus: true, avAction: "activated", product: "Webroot"
  }, "Removed 1 trace of malware and 2 malicious policies. Cleared 250 MB of temporary files. Activated Webroot.");
});

test("a note needs content and a signature but previews unsigned content", () => {
  const draft = { device: "ipad", extra: " Returned to customer! " };
  assert.match(buildNote({ initials: "QA", extra: " " }).error, /service or add a note/);
  const unsigned = buildNote({ ...draft, initials: " " });
  assert.match(unsigned.error, /initials/);
  assert.equal(unsigned.body, "Returned to customer!");
  expectNote(draft, "Returned to customer!");
});

test("incomplete repairs, invalid data sizes and invalid malware counts are flagged", () => {
  const base = { device: "pc", initials: "QA" };
  assert.match(buildNote({ ...base, hardware: true, repairType: "parts", parts: [], otherParts: ", " }).error,
    /component/);
  assert.match(buildNote({ ...base, backup: true, backupStatus: "done", amount: "0", unit: "GB" }).error,
    /greater than zero/);
  assert.match(buildNote({ ...base, tuneup: true, tempSize: "-1", tempUnit: "MB" }).error, /greater than zero/);
  for (const counts of [{ traces: "-1" }, { policies: "1.5" }]) {
    assert.match(buildNote({ ...base, malware: true, ...counts }).error, /whole numbers/);
  }
});
