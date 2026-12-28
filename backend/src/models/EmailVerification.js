const { prisma } = require('../config/db');

const EmailVerificationModel = {
  async invalidatePendingForEmail(email) {
    const cleanEmail = String(email).trim().toLowerCase();
    return prisma.orderEmailVerification.updateMany({
      where: {
        email: cleanEmail,
        consumed_at: null
      },
      data: {
        consumed_at: new Date()
      }
    });
  },

  async create({ email, otpHash, expiresAt }) {
    return prisma.orderEmailVerification.create({
      data: {
        email: String(email).trim().toLowerCase(),
        otp_hash: otpHash,
        expires_at: expiresAt
      },
      select: {
        id: true,
        email: true,
        expires_at: true
      }
    });
  },

  async findLatestByIdAndEmail(id, email) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId)) return null;
    return prisma.orderEmailVerification.findFirst({
      where: {
        id: numericId,
        email: String(email).trim().toLowerCase()
      }
    });
  },

  async incrementAttempts(id) {
    return prisma.orderEmailVerification.update({
      where: { id: Number(id) },
      data: { attempts: { increment: 1 } }
    });
  },

  async markVerified(id, newExpiresAt) {
    return prisma.orderEmailVerification.update({
      where: { id: Number(id) },
      data: {
        verified_at: new Date(),
        expires_at: newExpiresAt
      },
      select: {
        id: true,
        email: true,
        verified_at: true,
        expires_at: true
      }
    });
  },

  async consumePendingInTx(tx, verificationId, email) {
    const numericId = Number(verificationId);
    if (!Number.isInteger(numericId)) return false;

    const result = await tx.orderEmailVerification.updateMany({
      where: {
        id: numericId,
        email: String(email).trim().toLowerCase(),
        consumed_at: null,
        expires_at: { gt: new Date() }
      },
      data: {
        verified_at: new Date(),
        consumed_at: new Date()
      }
    });

    return result.count === 1;
  },

  /**
   * Atomically consumes a verified email token inside a checkout DB transaction
   * so each verification can only be used for one order.
   */
  async consumeInTx(tx, verificationId, email) {
    const numericId = Number(verificationId);
    if (!Number.isInteger(numericId)) return false;

    const result = await tx.orderEmailVerification.updateMany({
      where: {
        id: numericId,
        email: String(email).trim().toLowerCase(),
        verified_at: { not: null },
        consumed_at: null,
        expires_at: { gt: new Date() }
      },
      data: {
        consumed_at: new Date()
      }
    });

    return result.count === 1;
  }
};

module.exports = EmailVerificationModel;
