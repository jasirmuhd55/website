const { prisma } = require('../config/db');

const AdminModel = {
  async findByEmail(email) {
    return prisma.admin.findFirst({
      where: { email: String(email).trim().toLowerCase() },
      select: {
        id: true,
        name: true,
        email: true,
        password_hash: true,
        role: true,
        token_version: true
      }
    });
  },

  async findById(id) {
    return prisma.admin.findUnique({
      where: { id: Number(id) },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        token_version: true
      }
    });
  },

  async findAuthById(id) {
    return prisma.admin.findUnique({
      where: { id: Number(id) },
      select: {
        id: true,
        name: true,
        email: true,
        password_hash: true,
        role: true,
        token_version: true
      }
    });
  },

  async existsByEmail(email, excludeId = null) {
    const where = {
      email: String(email).trim().toLowerCase(),
      ...(excludeId ? { id: { not: Number(excludeId) } } : {})
    };
    const admin = await prisma.admin.findFirst({
      where,
      select: { id: true }
    });
    return Boolean(admin);
  },

  async updateCredentials(id, { email, passwordHash }) {
    const data = {
      token_version: { increment: 1 }
    };
    if (email) {
      data.email = String(email).trim().toLowerCase();
    }
    if (passwordHash) {
      data.password_hash = passwordHash;
    }

    return prisma.admin.update({
      where: { id: Number(id) },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        token_version: true
      }
    });
  }
};

module.exports = AdminModel;
