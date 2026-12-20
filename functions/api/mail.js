const DEFAULT_FROM = "Interview Prep <noreply@send.cartawy.me>";

export async function sendMail(env, { to, subject, text, html }) {
  const key = env.RESEND_API_KEY;
  if (!key) return { sent: false, reason: "not-configured" };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: "Bearer " + key, "content-type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM || DEFAULT_FROM, to: [to], subject, text, html }),
  });
  if (!response.ok) return { sent: false, reason: "provider", status: response.status };
  return { sent: true };
}

export function confirmEmail(link) {
  const subject = "Confirm your email for Interview Prep";
  const text = [
    "Confirm your email for Interview Prep",
    "",
    "Open this link to finish setting up your account:",
    link,
    "",
    "The link works for 24 hours. After you confirm, your files and boards open on any device.",
    "Studying needs no account, so everything stays readable while you wait.",
    "",
    "If you did not create this account, ignore this message and nothing happens.",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#f7f3ea;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1c1a15">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;margin:0 auto;background:#fffdf8;border:1px solid #e4ddce;border-radius:12px">
    <tr><td style="padding:32px 32px 8px">
      <p style="margin:0;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#847b6a">Interview Prep</p>
      <h1 style="margin:14px 0 0;font-family:Georgia,serif;font-weight:400;font-size:26px;line-height:1.2">Confirm your email</h1>
      <p style="margin:16px 0 0;font-size:15px;line-height:1.6;color:#4d4739">Open the link below to finish setting up your account. The link works for 24 hours.</p>
      <p style="margin:24px 0 0"><a href="${link}" style="display:inline-block;background:#c9a227;color:#1b1a15;text-decoration:none;font-size:14px;font-weight:500;padding:12px 22px;border-radius:10px">Confirm my email</a></p>
      <p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#847b6a">Or paste this into your browser:<br /><span style="color:#4d4739;word-break:break-all">${link}</span></p>
    </td></tr>
    <tr><td style="padding:24px 32px 32px">
      <hr style="border:0;border-top:1px solid #e4ddce;margin:0 0 18px" />
      <p style="margin:0;font-size:13px;line-height:1.6;color:#847b6a">Studying needs no account, so everything stays readable while you wait. If you did not create this account, ignore this message and nothing happens.</p>
    </td></tr>
  </table>
</body></html>`;
  return { subject, text, html };
}

export function resetEmail(link) {
  const subject = "Set a new password for Interview Prep";
  const text = [
    "Set a new password for Interview Prep",
    "",
    "Open this link to choose a new password:",
    link,
    "",
    "The link works once, for one hour. If you did not ask for this, ignore it and your password stays the same.",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#f7f3ea;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1c1a15">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;margin:0 auto;background:#fffdf8;border:1px solid #e4ddce;border-radius:12px">
    <tr><td style="padding:32px 32px 8px">
      <p style="margin:0;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#847b6a">Interview Prep</p>
      <h1 style="margin:14px 0 0;font-family:Georgia,serif;font-weight:400;font-size:26px;line-height:1.2">Set a new password</h1>
      <p style="margin:16px 0 0;font-size:15px;line-height:1.6;color:#4d4739">Open the link below to choose a new password. It works once, for one hour.</p>
      <p style="margin:24px 0 0"><a href="${link}" style="display:inline-block;background:#c9a227;color:#1b1a15;text-decoration:none;font-size:14px;font-weight:500;padding:12px 22px;border-radius:10px">Choose a new password</a></p>
      <p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#847b6a">Or paste this into your browser:<br /><span style="color:#4d4739;word-break:break-all">${link}</span></p>
    </td></tr>
    <tr><td style="padding:24px 32px 32px">
      <hr style="border:0;border-top:1px solid #e4ddce;margin:0 0 18px" />
      <p style="margin:0;font-size:13px;line-height:1.6;color:#847b6a">If you did not ask for this, ignore it and your password stays the same.</p>
    </td></tr>
  </table>
</body></html>`;
  return { subject, text, html };
}

export function signupNotice(link) {
  const subject = "Someone tried to sign up with your address";
  const text = [
    "Someone tried to create an Interview Prep account with this address.",
    "",
    "You already have an account, so nothing changed and no new account was made.",
    "If that was you, sign in instead:",
    link,
    "",
    "If it was not you, you can ignore this message.",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#f7f3ea;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1c1a15">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;margin:0 auto;background:#fffdf8;border:1px solid #e4ddce;border-radius:12px">
    <tr><td style="padding:32px 32px 32px">
      <p style="margin:0;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#847b6a">Interview Prep</p>
      <h1 style="margin:14px 0 0;font-family:Georgia,serif;font-weight:400;font-size:24px;line-height:1.25">Someone tried to sign up with your address</h1>
      <p style="margin:16px 0 0;font-size:15px;line-height:1.6;color:#4d4739">You already have an account, so nothing changed and no new account was made. If that was you, sign in instead.</p>
      <p style="margin:22px 0 0"><a href="${link}" style="display:inline-block;background:#c9a227;color:#1b1a15;text-decoration:none;font-size:14px;font-weight:500;padding:12px 22px;border-radius:10px">Sign in</a></p>
      <p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#847b6a">If it was not you, ignore this message.</p>
    </td></tr>
  </table>
</body></html>`;
  return { subject, text, html };
}
