const { prisma } = require('../config/db');

function serializePayment(payment) {
  if (!payment) return null;
  return {
    ...payment,
    amount: Number(payment.amount)
  };
}

const PaymentModel = {
  async create(tx, data) {
    await tx.payment.create({
      data: {
        order_id: data.order_id,
        transaction_id: data.transaction_id,
        payment_method: data.payment_method,
        card_brand: data.card_brand,
        card_last4: data.card_last4,
        upi_id: data.upi_id,
        amount: data.amount,
        currency: 'USD',
        status: 'succeeded',
        gateway_response: data.gateway_response
      }
    });
  },

  async findByOrderId(orderId) {
    const payment = await prisma.payment.findFirst({
      where: { order_id: Number(orderId) }
    });
    return serializePayment(payment);
  },

  async findPublicByOrderId(orderId) {
    const payment = await prisma.payment.findFirst({
      where: { order_id: Number(orderId) },
      select: {
        transaction_id: true,
        payment_method: true,
        card_brand: true,
        card_last4: true,
        upi_id: true,
        amount: true,
        currency: true,
        status: true,
        paid_at: true
      }
    });
    return serializePayment(payment);
  },

  async markRefundedByOrderId(tx, orderId) {
    await tx.payment.updateMany({
      where: { order_id: Number(orderId) },
      data: { status: 'refunded' }
    });
  }
};

module.exports = PaymentModel;
