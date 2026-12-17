/**
 * Sends a one-time checkout verification code to the customer's email.
 * Uses EMAIL_WEBHOOK_URL if configured, otherwise falls back to sandbox logging in non-production.
 */
function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function maskPhone(phone) {
  const raw = String(phone || '').trim();
  if (raw.length <= 4) return '••••';
  return `••••${raw.slice(-4)}`;
}

async function sendCheckoutOtp(email, code) {
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL;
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
        subject: 'PureGlow Checkout Verification Code',
        text: `Your PureGlow order verification code is ${code}. It expires in 10 minutes.`
      })
    });

    if (!res.ok) {
      throw new Error(`Email delivery failed (${res.status}).`);
    }

    return { deliveryMode: 'webhook', sandboxCode: null };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Email delivery service is not configured for production.');
  }

  console.log(`[EMAIL SANDBOX] Checkout verification code for ${email}: ${code}`);
  return { deliveryMode: 'sandbox', sandboxCode: code };
}

module.exports = {
  maskEmail,
  maskPhone,
  sendCheckoutOtp
};
