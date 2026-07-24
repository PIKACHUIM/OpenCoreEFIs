/**
 * Resend 邮件发送服务
 */

const RESEND_API = "https://api.resend.com/emails";

export async function sendEmail(
  bindings: { RESEND_API_KEY: string; RESEND_FROM?: string },
  to: string, subject: string, htmlBody: string
): Promise<boolean> {
  const apiKey = bindings.RESEND_API_KEY;
  if (!apiKey) return false;
  try {
    const res = await fetch(RESEND_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from: bindings.RESEND_FROM || "Hackintosh Bootloader <noreply@ocdata.524228.xyz>", to: [to], subject, html: htmlBody }),
    });
    return res.ok;
  } catch { return false; }
}

export async function sendVerificationCode(
  bindings: { RESEND_API_KEY: string; RESEND_FROM?: string },
  email: string, code: string
): Promise<boolean> {
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:440px;margin:0 auto;padding:24px;background:#f1f5f9">
      <div style="background:#fff;border-radius:16px;padding:32px;text-align:center">
        <h2 style="color:#0f172a;margin:0 0 4px">Email Verification</h2>
        <p style="color:#64748b;font-size:14px;margin:0 0 20px">Enter this code to verify your Hackintosh Bootloader account:</p>
        <div style="background:#f8fafc;border:2px dashed #e2e8f0;border-radius:12px;padding:20px;margin:0 0 20px">
          <span style="font-size:32px;font-weight:700;letter-spacing:8px;font-family:monospace;color:#0f172a">${code}</span>
        </div>
        <p style="color:#94a3b8;font-size:12px;margin:0">Code expires in 10 minutes. If you didn't request this, ignore this email.</p>
      </div>
    </div>`;
  return sendEmail(bindings, email, "Verification Code — Hackintosh Bootloader", html);
}

export async function sendWelcomeEmail(
  bindings: { RESEND_API_KEY: string; RESEND_FROM?: string }, email: string
): Promise<void> {
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#f8fafc">
      <div style="background:#fff;border-radius:12px;padding:32px;box-shadow:0 2px 8px rgba(0,0,0,0.08)">
        <h2 style="color:#1e293b;margin:0 0 8px">Welcome to Hackintosh Bootloader!</h2>
        <p style="color:#64748b;line-height:1.6">Your account <strong>${email}</strong> has been created successfully.</p>
        <p style="color:#64748b;line-height:1.6">You can now submit EFI configurations, browse community builds, and bookmark your favorite setups.</p>
        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0"><p style="color:#94a3b8;font-size:12px;margin:0">Hackintosh Bootloader Collection &middot; Open source community</p></div>
      </div>
    </div>`;
  await sendEmail(bindings, email, "Welcome to Hackintosh Bootloader!", html);
}
