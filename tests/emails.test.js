const test = require("node:test");
const assert = require("node:assert/strict");
const { buildEmail } = require("../emails.js");

test("pickup uses readable paragraphs, keeps extra lines and omits unspecified call attempts", () => {
  const email = buildEmail({
    template: "pickup", agent: "  Alex  ", device: "MacBook  Pro",
    customer: "  Sam ", extra: " Bring your charger.\nAsk for Alex. "
  });
  assert.equal(email.error, "");
  assert.equal(email.subject, "Your MacBook Pro is ready for pickup");
  assert.match(email.body, /^Hi Sam,\n\nYour MacBook Pro is ready for pickup\.\n\n/);
  assert.match(email.body, /photo ID/);
  assert.match(email.body, /\n\nBring your charger\.\nAsk for Alex\.\n\nThank you,\nAlex$/);
  assert.doesNotMatch(email.body, /reach you|too late/);
});

test("pickup can be anonymous and includes only the selected reason", () => {
  const pickup = { template: "pickup", agent: "Jordan" };
  const late = buildEmail({ ...pickup, reason: "late" });
  assert.equal(late.error, "");
  assert.match(late.body, /^Hello,\n\nYour device is ready for pickup\. It was too late/);
  assert.doesNotMatch(late.body, /reach you/);
  const missed = buildEmail({ ...pickup, reason: "unable" });
  assert.match(missed.body, /reach you by phone/);
  assert.doesNotMatch(missed.body, /too late/);
});

test("BitLocker directs the customer to Microsoft and in-person key entry", () => {
  const email = buildEmail({ template: "bitlocker", agent: "Jordan", reason: "late" });
  assert.equal(email.error, "");
  assert.match(email.body, /https:\/\/aka\.ms\/myrecoverykey/);
  assert.match(email.body, /in the store/);
  assert.match(email.body, /Don't send your key or password by email/);
  assert.doesNotMatch(email.body, /reply|too late/i);
});

test("part failure needs an identified part and handles articles and punctuation", () => {
  const fields = { template: "partfailed", agent: "Jordan", device: "laptop" };
  assert.match(buildEmail({ ...fields, part: " " }).error, /part/);
  for (const part of ["SSD", " the SSD. "]) {
    const email = buildEmail({ ...fields, part });
    assert.equal(email.error, "");
    assert.match(email.body, /replace the SSD in your laptop/);
  }
});

test("overnight recap handles identifiers independently and omits customer email fields", () => {
  const data = {
    template: "closing", count: "1", agent: "Avery",
    customer: "Private", device: "Private", extra: "Private",
    items: [
      { name: "Chris", wo: "WO #001", status: "Needs a battery" },
      { wo: "#002", status: "Waiting for pickup" },
      { name: "Morgan", status: "Testing" },
      { name: "", wo: "", status: "" }
    ]
  };
  const email = buildEmail(data);
  assert.equal(email.error, "");
  assert.equal(email.body, [
    "Hi team,", "", "1 iPhone repair today.", "", "3 devices staying overnight",
    "• Chris (WO #001) — Needs a battery", "• WO #002 — Waiting for pickup",
    "• Morgan — Testing", "", "Thank you,", "Avery"
  ].join("\n"));
});

test("empty recap distinguishes an unknown count from zero and rejects invalid counts", () => {
  const recap = { template: "closing", agent: "Alex", items: [] };
  const empty = buildEmail(recap);
  assert.equal(empty.error, "");
  assert.match(empty.body, /No devices are staying overnight/);
  assert.doesNotMatch(empty.body, /iPhone/);
  assert.match(buildEmail({ ...recap, count: "0" }).body, /0 iPhone repairs/);
  for (const count of ["-1", "1.2", "3e4", "many"]) {
    assert.match(buildEmail({ ...recap, count }).error, /whole number/);
  }
});

test("partial rows cannot be copied or mistaken for an empty recap", () => {
  for (const row of [{ name: "Ana" }, { wo: "44" }, { status: "Pending" }]) {
    const email = buildEmail({ template: "closing", agent: "Avery", items: [{}, row] });
    assert.match(email.error, /device 2/);
    assert.doesNotMatch(email.body, /No devices/);
  }
});

test("all templates require a signature but still offer a clean preview", () => {
  for (const template of ["pickup", "bitlocker", "partfailed", "closing"]) {
    const email = buildEmail({ template, agent: "  ", part: "battery" });
    assert.match(email.error, /your name/);
    assert.ok(email.body && email.subject);
    assert.doesNotMatch(email.body, /undefined|Thank you,|\n{3}/);
  }
  assert.deepEqual(buildEmail({}), { subject: "", body: "", error: "Select an email template." });
});
