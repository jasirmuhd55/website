const { prisma } = require('../config/db');

const NewsletterModel = {
  async subscribe(email) {
    const cleanEmail = String(email).trim().toLowerCase();
    await prisma.newsletterSubscriber.upsert({
      where: { email: cleanEmail },
      update: {},
      create: { email: cleanEmail }
    });
  }
};

module.exports = NewsletterModel;
