// Sends one real test message through Resend with the server's own settings,
// without switching the public form on.
//   node --env-file=/etc/hyphen-web.env scripts/test-email.mjs
const { RESEND_API_KEY, ENQUIRY_TO, ENQUIRY_FROM } = process.env;
const missing = Object.entries({ RESEND_API_KEY, ENQUIRY_TO, ENQUIRY_FROM }).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.error(`Not sent. Missing: ${missing.join(", ")}`);
  process.exit(1);
}
const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    from: ENQUIRY_FROM,
    to: [ENQUIRY_TO],
    subject: "Hyphen website: delivery test",
    text: `Delivery test sent ${new Date().toISOString()}. If this arrived in the inbox (not spam), enquiry email is working.`,
  }),
  signal: AbortSignal.timeout(10000),
});
console.log(res.ok ? `Accepted by Resend for ${ENQUIRY_TO}. Now check that inbox, including spam.` : `Not sent: HTTP ${res.status} ${await res.text()}`);
process.exit(res.ok ? 0 : 1);
