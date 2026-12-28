/**
 * Sends a one-time 6-digit login code to the customer's email.
 * Priority: Resend API (RESEND_API_KEY) -> EMAIL_WEBHOOK_URL -> non-production sandbox preview.
 */
function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function buildOtpHtml(code) {
  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; background: #f8f1e9; border: 1px solid #e5d8cc; border-radius: 14px; color: #22241c;">
      <h2 style="margin: 0 0 8px; font-size: 24px; color: #333824;">PureGlow Login Code</h2>
      <p style="margin: 0 0 20px; font-size: 14px; color: #6d665f;">Use the one-time verification code below to sign in to your PureGlow account. This code expires in <strong>10 minutes</strong>.</p>
      <div style="font-size: 32px; font-weight: 700; letter-spacing: 0.28em; text-align: center; padding: 16px; background: #fffaf6; border: 1px solid #e5d8cc; border-radius: 10px; color: #333824;">
        ${code}
      </div>
      <p style="margin: 20px 0 0; font-size: 12px; color: #6d665f;">If you did not request this code, you can safely ignore this email.</p>
    </div>
  `.trim();
}

async function sendLoginOtp(email, code) {
  const resendApiKey = String(process.env.RESEND_API_KEY || '').trim();
  const fromEmail = String(process.env.RESEND_FROM_EMAIL || 'PureGlow <onboarding@resend.dev>').trim();
  const subject = `${code} is your PureGlow login code`;
  const text = `Your PureGlow login code is ${code}. It expires in 10 minutes. If you did not request this code, ignore this email.`;

  if (resendApiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject,
        text,
        html: buildOtpHtml(code)
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = errData?.message || `Resend email delivery failed (${res.status}).`;
      const err = new Error(msg);
      err.statusCode = 502;
      throw err;
    }

    return { deliveryMode: 'resend', sandboxCode: null };
  }

  const webhookUrl = String(process.env.EMAIL_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.EMAIL_WEBHOOK_TOKEN
          ? { Authorization: `Bearer ${process.env.EMAIL_WEBHOOK_TOKEN}` }
          : {})
      },
      body: JSON.stringify({
        to: email,
        subject,
        text
      })
    });

    if (!res.ok) {
      const err = new Error(`Email delivery failed (${res.status}).`);
      err.statusCode = 502;
      throw err;
    }

    return { deliveryMode: 'webhook', sandboxCode: null };
  }

  if (process.env.NODE_ENV === 'production') {
    const err = new Error('Email delivery service is not configured. Set RESEND_API_KEY in backend/.env.');
    err.statusCode = 503;
    throw err;
  }

  console.log(`[EMAIL SANDBOX] Login OTP code for ${email}: ${code}`);
  return { deliveryMode: 'sandbox', sandboxCode: code };
}

module.exports = {
  maskEmail,
  sendLoginOtp
};
