// Keep the preview usable as fields are filled in. Only copying needs a complete draft.
function buildEmail(data) {
  const line = value => (value ?? "").trim().replace(/\s+/g, " ");
  const agent = line(data.agent);
  const customer = line(data.customer);
  const device = line(data.device) || "device";
  const closing = data.template === "closing";
  const paragraphs = [closing ? "Hi team," : customer ? `Hi ${customer},` : "Hello,"];
  let subject;
  let error = "";

  switch (data.template) {
    case "pickup": {
      subject = `Your ${device} is ready for pickup`;
      const reason = data.reason === "late" ? "It was too late to call when we finished the work."
        : data.reason === "unable" ? "We couldn't reach you by phone." : "";
      paragraphs.push(
        [`${subject}.`, reason].filter(Boolean).join(" "),
        "Please bring a photo ID. To book a pickup time, use the Best Buy app, visit BestBuy.com, or call the number on your service receipt.",
        "Walk-ins are welcome, but appointments take priority."
      );
      break;
    }

    case "bitlocker":
      subject = "BitLocker recovery key needed for service";
      paragraphs.push(
        `BitLocker is protecting your ${device}. We need you to unlock it before we can continue the repair.`,
        "On another device, go to https://aka.ms/myrecoverykey and sign in with the Microsoft account you used for setup. For a work or school device, contact your IT team.",
        "Please visit us in the store to match the key ID on the screen and enter the corresponding 48-digit recovery key. Don't send your key or password by email."
      );
      break;

    case "partfailed": {
      subject = `Replacement part needed for your ${device}`;
      const part = line(data.part).replace(/[.!?]+$/, "").trim();
      if (!part) error = "Enter the part that failed.";
      const component = !part ? "a part" : /^(a|an|the) /i.test(part) ? part : `the ${part}`;
      paragraphs.push(
        `Our tests showed that we need to replace ${component} in your ${device} to finish the repair.`,
        "Please call the number on your service receipt to discuss your options or schedule a return visit."
      );
      break;
    }

    case "closing": {
      subject = "Closing recap and overnight devices";
      const rawCount = line(data.count);
      if (rawCount) {
        const count = Number(rawCount);
        if (!/^\d+$/.test(rawCount) || !Number.isSafeInteger(count)) {
          error = "Enter a whole number of iPhone repairs, zero or higher.";
        } else {
          paragraphs.push(`${count} iPhone ${count === 1 ? "repair" : "repairs"} today.`);
        }
      }

      const rows = [];
      for (const [index, item] of (data.items ?? []).entries()) {
        const name = line(item.name);
        const rawOrder = line(item.wo);
        const status = line(item.status);
        if (!name && !rawOrder && !status) continue;
        const wo = rawOrder.replace(/^WO(?=\s|#|\d)/i, "").trim().replace(/^#\s*/, "");
        if ((!name && !wo) || !status) {
          error ||= `For device ${index + 1}, enter a name or work order and a status.`;
          continue;
        }
        const label = wo ? `WO #${wo}` : "";
        const who = name && wo ? `${name} (${label})` : name || label;
        rows.push(`• ${who} — ${status}`);
      }
      if (rows.length) {
        paragraphs.push(`${rows.length} ${rows.length === 1 ? "device" : "devices"} staying overnight\n${rows.join("\n")}`);
      } else if (!error) {
        paragraphs.push("No devices are staying overnight.");
      }
      break;
    }

    default:
      return { subject: "", body: "", error: "Select an email template." };
  }

  const extra = data.extra?.trim();
  if (!closing && extra) paragraphs.push(extra);
  if (agent) paragraphs.push(`Thank you,\n${agent}`);
  else error ||= "Enter your name to sign the email.";
  return { subject, body: paragraphs.join("\n\n"), error };
}

if (typeof module !== "undefined") module.exports = { buildEmail };
