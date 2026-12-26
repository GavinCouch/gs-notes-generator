// A service counts only when selected. Do not infer a test result or data retention.
function buildNote(data) {
  const lines = [];
  const errors = [];
  const clean = value => (value || "").trim().replace(/\s+/g, " ");
  const end = value => /[.!?]$/.test(value) ? value : value + ".";
  const say = text => lines.push(end(text));
  const list = values => new Intl.ListFormat("en").format(values);
  const unique = values => {
    const seen = new Set();
    return values.filter(item => {
      const key = item.toLowerCase();
      if (!item || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const parts = text => unique(clean(text).split(",").map(item => item.trim().replace(/\.$/, "")));
  const article = part => /^(a|an|the) /i.test(part) ? part : "the " + part;
  const device = { pc: "PC", mac: "Mac", iphone: "iPhone", ipad: "iPad" }[data.device] || "device";
  const size = (value, unit) => {
    if (!value) return "";
    if (!Number.isFinite(+value) || +value <= 0) {
      errors.push("Enter a data size greater than zero.");
      return "";
    }
    return Number(value) + " " + unit;
  };

  if (data.diagnostics) {
    if (data.result === "passed") say(`The ${device} passed all diagnostic tests`);
    else if (data.result === "failed") {
      const issues = parts(data.issues);
      say(issues.length ? "Diagnostics found a problem with " + list(issues.map(article))
        : `The ${device} failed diagnostic testing`);
    } else say(`Ran diagnostics on the ${device}`);
  }

  if (data.backup) {
    const dest = clean(data.destination);
    const to = dest ? " to " + dest : "";
    if (data.backupStatus === "failed") {
      say("Could not back up the data" + to);
      if (clean(data.backupReason)) say(clean(data.backupReason));
    } else {
      const amount = size(data.amount, data.unit);
      say("Backed up " + (amount ? amount + " of data" : "the data") + to);
    }
  }

  if (data.hardware) {
    const failed = data.repairStatus === "failed";
    const action = (past, verb, object) => say((failed ? "Could not " + verb : past) + " " + object);
    if (data.repairType === "whole") action("Replaced", "replace", "the " + device);
    else if (data.repairType === "build") {
      say(failed ? "Could not complete the custom PC build" : "Built a custom PC");
    } else if (data.repairType === "reassemble") action("Reassembled", "reassemble", "the customer’s PC");
    else {
      const installed = [], replaced = [], repaired = [];
      for (const part of data.parts || []) {
        if (part.action === "install") installed.push(part.name);
        else if (part.action === "repair") repaired.push(article(part.name));
        else replaced.push(article(part.name));
      }
      replaced.push(...parts(data.otherParts).map(article));
      if (installed.length) action("Installed", "install", list(installed));
      if (replaced.length) action("Replaced", "replace", list(unique(replaced)));
      if (repaired.length) action("Repaired", "repair", list(repaired));
      if (!installed.length && !repaired.length && !replaced.length) {
        errors.push("Choose a component or enter a part under Hardware repair.");
      }
    }
    if (failed && clean(data.repairReason)) say(clean(data.repairReason));
  }

  if (data.os) {
    const os = clean(data.system) || "the operating system";
    if (data.files === "clean") say("Performed a clean installation of " + os);
    else if (data.files === "kept") say(`Installed ${os} and kept personal files`);
    else say("Installed " + os);
  }
  if (data.setup) say(`Set up the ${device}`);

  if (data.malware) {
    const removed = [];
    for (const [count, single, plural] of [
      [data.traces, "trace of malware", "traces of malware"],
      [data.policies, "malicious policy", "malicious policies"]
    ]) {
      if (!count) continue;
      if (!Number.isSafeInteger(+count) || +count < 0) errors.push("Use whole numbers of zero or more for malware counts.");
      else if (+count) removed.push(count + " " + (+count === 1 ? single : plural));
    }
    say(removed.length ? "Removed " + list(removed) : "Ran a malware removal scan");
  }
  if (data.tuneup) {
    const temp = size(data.tempSize, data.tempUnit);
    if (data.optimized) say("Optimized system settings");
    if (temp) say(`Cleared ${temp} of temporary files`);
    if (data.bloatware) say("Removed unwanted preinstalled apps");
    if (!data.optimized && !temp && !data.bloatware) say("Performed a system tune-up");
  }
  const apps = data.software ? parts(data.apps) : [];
  if (data.software && !apps.length) apps.push("the requested software");
  const antivirus = clean(data.product) || "antivirus software";
  if (data.antivirus && data.avAction !== "activated") apps.push(antivirus);
  const installs = unique(apps);
  if (data.antivirus && data.avAction === "both" && installs.length === 1) {
    say("Installed and activated " + antivirus);
  } else {
    if (installs.length) say("Installed " + list(installs));
    if (data.antivirus && ["both", "activated"].includes(data.avAction)) say("Activated " + antivirus);
  }
  if (data.updates) {
    if (data.updateType === "drivers") say("Updated device drivers");
    else if (data.updateType === "both") say("Updated the operating system and device drivers");
    else say("Updated the operating system");
  }
  if (data.diagnostics && data.result === "failed") {
    if (data.followup === "passed") say(`The ${device} passed all tests after service`);
    if (data.followup === "failed") say(`The ${device} still failed testing after service`);
    if (data.followup === "recommend") say("Recommended replacing the affected hardware");
  }
  if (data.recycled) say(`Recycled the ${device} at the customer’s request`);
  if (data.extra?.trim()) say(data.extra.trim());

  const initials = clean(data.initials).toUpperCase();
  if (!lines.length) errors.push("Select a service or add a note first.");
  if (!initials) errors.push("Enter your initials to sign the note.");
  const body = lines.join(" ") + (lines.length && initials ? " – " + initials : "");
  return { body, error: errors[0] || "" };
}

if (typeof module !== "undefined") module.exports = { buildNote };
