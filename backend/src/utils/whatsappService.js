/**
 * Formats and delivers complete order details to the admin's WhatsApp
 * via Meta WhatsApp Cloud API, a custom webhook, or a pre-filled wa.me link.
 */

function normalizeWhatsAppNumber(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function formatOrderWhatsAppMessage(order) {
  const itemLines = (order.items || []).map(
    (it, idx) =>
      `${idx + 1}. ${it.product_name}${it.size_label ? ` (${it.size_label})` : ''} x ${it.quantity} = $${Number(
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
    `Subtotal: $${Number(order.subtotal || 0).toFixed(2)}`,
    ...(Number(order.discount_amount || 0) > 0
      ? [`Discount${order.promo_code ? ` (${order.promo_code})` : ''}: -$${Number(order.discount_amount).toFixed(2)}`]
      : []),
    `Shipping: ${Number(order.shipping_amount || 0) === 0 ? 'Free' : `$${Number(order.shipping_amount).toFixed(2)}`}`,
    `*Total Paid: $${Number(order.total_amount || 0).toFixed(2)}*`,
    `Payment: ${paymentLabel}`,
    `Txn ID: ${txnId}`
  ];

  return lines.join('\n');
}

function buildWhatsAppShareUrl(order, recipientNumber = process.env.ADMIN_WHATSAPP_NUMBER) {
  const digits = normalizeWhatsAppNumber(recipientNumber);
  const text = encodeURIComponent(formatOrderWhatsAppMessage(order));
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

async function sendAdminOrderWhatsApp(order, overrideNumber = null) {
  const recipient = normalizeWhatsAppNumber(overrideNumber || process.env.ADMIN_WHATSAPP_NUMBER);
  const message = formatOrderWhatsAppMessage(order);
  const whatsappUrl = buildWhatsAppShareUrl(order, recipient);

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

  // 1. Meta WhatsApp Cloud API (automated server-side delivery)
  if (phoneNumberId && accessToken && recipient) {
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
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error?.message || `WhatsApp Cloud API error (${res.status})`);
    }

    return {
      delivered: true,
      mode: 'cloud_api',
      recipient,
      messageId: data.messages?.[0]?.id || null,
      message,
      whatsappUrl
    };
  }

  // 2. Custom WhatsApp Webhook (e.g. Twilio / n8n / WATI bridge)
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL;
  if (webhookUrl) {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.WHATSAPP_WEBHOOK_TOKEN
          ? { Authorization: `Bearer ${process.env.WHATSAPP_WEBHOOK_TOKEN}` }
          : {})
      },
      body: JSON.stringify({
        to: recipient || null,
        message,
        orderNumber: order.order_number,
        order
      })
    });

    if (!res.ok) {
      throw new Error(`WhatsApp webhook failed (${res.status})`);
    }

    return {
      delivered: true,
      mode: 'webhook',
      recipient: recipient || null,
      message,
      whatsappUrl
    };
  }

  // 3. Fallback: Click-to-Chat link + sandbox console log
  console.log(`[WHATSAPP SANDBOX] Order ${order.order_number} formatted for WhatsApp:\n${message}`);
  return {
    delivered: false,
    mode: 'link',
    recipient: recipient || null,
    message,
    whatsappUrl
  };
}

module.exports = {
  normalizeWhatsAppNumber,
  formatOrderWhatsAppMessage,
  buildWhatsAppShareUrl,
  sendAdminOrderWhatsApp
};
