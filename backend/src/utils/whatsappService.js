const SiteSettingModel = require('../models/SiteSetting');

/**
 * Formats and delivers complete order details to the admin's WhatsApp
 * via Meta WhatsApp Cloud API, CallMeBot, a custom webhook, or a pre-filled wa.me link.
 */

function normalizeWhatsAppNumber(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function formatOrderWhatsAppMessage(order) {
  const itemLines = (order.items || []).map(
    (it, idx) =>
      `${idx + 1}. ${it.product_name}${it.size_label ? ` (${it.size_label})` : ''} x ${it.quantity} = ₹${Number(
        it.line_total
      ).toFixed(2)}`
  );

  const addressParts = [
    order.address_line1,
    order.address_line2,
    `${order.city}, ${order.state} ${order.postal_code}`,
    order.country
  ].filter(Boolean);

  const paymentMethod = String(order.payment_method || order.payment?.payment_method || 'card').toUpperCase();
  const cardLast4 = order.card_last4 || order.payment?.card_last4;
  const upiId = order.upi_id || order.payment?.upi_id;
  const txnId = order.transaction_id || order.payment?.transaction_id || 'N/A';

  const paymentLabel = cardLast4
    ? `${paymentMethod} (•••• ${cardLast4})`
    : upiId
    ? `${paymentMethod} (${upiId})`
    : paymentMethod;

  const lines = [
    `*New PureGlow Order: ${order.order_number}*`,
    `Status: ${String(order.order_status || 'confirmed').toUpperCase()} | Payment: ${String(
      order.payment_status || 'paid'
    ).toUpperCase()}`,
    '',
    '*Customer Details*',
    `Name: ${order.customer_name}`,
    `Email: ${order.customer_email}`,
    `Phone: ${order.customer_phone}`,
    `Address: ${addressParts.join(', ')}`,
    ...(order.delivery_notes ? [`Notes: ${order.delivery_notes}`] : []),
    '',
    '*Ordered Items*',
    ...(itemLines.length ? itemLines : ['(No items)']),
    '',
    '*Order Summary*',
    `Subtotal: ₹${Number(order.subtotal || 0).toFixed(2)}`,
    ...(Number(order.discount_amount || 0) > 0
      ? [`Discount${order.promo_code ? ` (${order.promo_code})` : ''}: -₹${Number(order.discount_amount).toFixed(2)}`]
      : []),
    `Shipping: ${Number(order.shipping_amount || 0) === 0 ? 'Free' : `₹${Number(order.shipping_amount).toFixed(2)}`}`,
    `*Total Paid: ₹${Number(order.total_amount || 0).toFixed(2)}*`,
    `Payment: ${paymentLabel}`,
    `Txn ID: ${txnId}`
  ];

  return lines.join('\n');
}

function buildWhatsAppShareUrlFromMessage(message, recipientNumber = process.env.ADMIN_WHATSAPP_NUMBER) {
  const digits = normalizeWhatsAppNumber(recipientNumber);
  const text = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

function buildWhatsAppShareUrl(order, recipientNumber = process.env.ADMIN_WHATSAPP_NUMBER) {
  return buildWhatsAppShareUrlFromMessage(formatOrderWhatsAppMessage(order), recipientNumber);
}

async function sendViaCloudApi({ recipient, message, phoneNumberId, accessToken }) {
  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: recipient,
      type: 'text',
      text: { body: message }
    }),
    signal: AbortSignal.timeout(8000)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error?.message || `WhatsApp Cloud API error (${res.status})`);
  }

  return {
    delivered: true,
    mode: 'cloud_api',
    recipient,
    messageId: data.messages?.[0]?.id || null
  };
}

async function sendViaCallMeBot({ recipient, message, apiKey }) {
  const endpoint = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
    recipient
  )}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'GET',
    signal: AbortSignal.timeout(8000)
  });

  const bodyText = await res.text().catch(() => '');
  if (!res.ok || /error|invalid|not registered/i.test(bodyText)) {
    throw new Error(bodyText.trim() || `CallMeBot error (${res.status})`);
  }

  return {
    delivered: true,
    mode: 'callmebot',
    recipient
  };
}

async function sendViaWebhook({ recipient, message, webhookUrl, webhookToken, order }) {
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(webhookToken ? { Authorization: `Bearer ${webhookToken}` } : {})
    },
    body: JSON.stringify({
      to: recipient || null,
      message,
      orderNumber: order?.order_number || null,
      order: order || null
    }),
    signal: AbortSignal.timeout(8000)
  });

  if (!res.ok) {
    throw new Error(`WhatsApp webhook failed (${res.status})`);
  }

  return {
    delivered: true,
    mode: 'webhook',
    recipient: recipient || null
  };
}

async function deliverWhatsAppMessage({ message, recipient, config, order = null, logLabel = 'Notification' }) {
  const whatsappUrl = buildWhatsAppShareUrlFromMessage(message, recipient);
  const provider = config.provider || 'auto';

  const canCloudApi = Boolean(config.phoneNumberId && config.accessToken && recipient);
  const canWebhook = Boolean(config.webhookUrl);
  const canCallMeBot = Boolean(config.callmebotApiKey && recipient);

  if (provider === 'cloud_api') {
    if (!canCloudApi) {
      throw new Error('Meta WhatsApp Cloud API requires Admin WhatsApp Number, Phone Number ID, and Access Token.');
    }
    const result = await sendViaCloudApi({
      recipient,
      message,
      phoneNumberId: config.phoneNumberId,
      accessToken: config.accessToken
    });
    return { ...result, message, whatsappUrl };
  }

  if (provider === 'callmebot') {
    if (!canCallMeBot) {
      throw new Error('CallMeBot requires Admin WhatsApp Number and CallMeBot API Key.');
    }
    const result = await sendViaCallMeBot({
      recipient,
      message,
      apiKey: config.callmebotApiKey
    });
    return { ...result, message, whatsappUrl };
  }

  if (provider === 'webhook') {
    if (!canWebhook) {
      throw new Error('Custom Webhook provider requires a Webhook URL.');
    }
    const result = await sendViaWebhook({
      recipient,
      message,
      webhookUrl: config.webhookUrl,
      webhookToken: config.webhookToken,
      order
    });
    return { ...result, message, whatsappUrl };
  }

  if (provider === 'auto') {
    if (canCloudApi) {
      const result = await sendViaCloudApi({
        recipient,
        message,
        phoneNumberId: config.phoneNumberId,
        accessToken: config.accessToken
      });
      return { ...result, message, whatsappUrl };
    }
    if (canWebhook) {
      const result = await sendViaWebhook({
        recipient,
        message,
        webhookUrl: config.webhookUrl,
        webhookToken: config.webhookToken,
        order
      });
      return { ...result, message, whatsappUrl };
    }
    if (canCallMeBot) {
      const result = await sendViaCallMeBot({
        recipient,
        message,
        apiKey: config.callmebotApiKey
      });
      return { ...result, message, whatsappUrl };
    }
  }

  console.log(`[WHATSAPP SANDBOX] ${logLabel} formatted for WhatsApp:\n${message}`);
  return {
    delivered: false,
    mode: 'link',
    recipient: recipient || null,
    message,
    whatsappUrl
  };
}

async function sendAdminOrderWhatsApp(order, overrideNumber = null, { onlyIfAutoEnabled = false } = {}) {
  const config = await SiteSettingModel.getWhatsAppSettings();
  if (onlyIfAutoEnabled && !config.autoEnabled) {
    return { skipped: true, reason: 'disabled' };
  }

  const recipient = normalizeWhatsAppNumber(overrideNumber || config.adminNumber);
  const message = formatOrderWhatsAppMessage(order);

  return deliverWhatsAppMessage({
    message,
    recipient,
    config,
    order,
    logLabel: `Order ${order.order_number}`
  });
}

async function sendTestWhatsAppAlert(overrideNumber = null) {
  const config = await SiteSettingModel.getWhatsAppSettings();
  const recipient = normalizeWhatsAppNumber(overrideNumber || config.adminNumber);
  const message = [
    '*PureGlow WhatsApp Alert Test*',
    'Your store is ready to automatically send new customer order details to this WhatsApp number.',
    `Time: ${new Date().toLocaleString()}`
  ].join('\n');

  return deliverWhatsAppMessage({
    message,
    recipient,
    config,
    logLabel: 'Test Alert'
  });
}

module.exports = {
  normalizeWhatsAppNumber,
  formatOrderWhatsAppMessage,
  buildWhatsAppShareUrl,
  sendAdminOrderWhatsApp,
  sendTestWhatsAppAlert
};
