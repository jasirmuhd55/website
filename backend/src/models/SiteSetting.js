const { prisma } = require('../config/db');

const CUSTOMER_CARE_EMAIL_KEY = 'customer_care_email';
const CUSTOMER_CARE_PHONE_KEY = 'customer_care_phone';

const WHATSAPP_KEYS = {
  autoEnabled: 'whatsapp_auto_enabled',
  adminNumber: 'whatsapp_admin_number',
  provider: 'whatsapp_provider',
  phoneNumberId: 'whatsapp_phone_number_id',
  accessToken: 'whatsapp_access_token',
  callmebotApiKey: 'whatsapp_callmebot_apikey',
  webhookUrl: 'whatsapp_webhook_url',
  webhookToken: 'whatsapp_webhook_token'
};

const ALL_WHATSAPP_KEY_LIST = Object.values(WHATSAPP_KEYS);

const DEFAULT_CUSTOMER_CARE = {
  email: 'care@pureglow.com',
  phone: '+91 98765 43210'
};

let tableEnsured = false;

const SiteSettingModel = {
  async ensureTable() {
    if (tableEnsured) return;
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS site_settings (
        setting_key VARCHAR(80) PRIMARY KEY,
        setting_value TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    // Ensure older VARCHAR(255) installations can store longer API tokens
    await prisma.$executeRawUnsafe(`
      ALTER TABLE site_settings MODIFY COLUMN setting_value TEXT NOT NULL
    `).catch(() => {});
    tableEnsured = true;
  },

  async seedDefaults() {
    await this.ensureTable();
    const defaults = [
      [CUSTOMER_CARE_EMAIL_KEY, DEFAULT_CUSTOMER_CARE.email],
      [CUSTOMER_CARE_PHONE_KEY, DEFAULT_CUSTOMER_CARE.phone],
      [WHATSAPP_KEYS.autoEnabled, 'true'],
      [WHATSAPP_KEYS.provider, 'auto']
    ];

    for (const [key, value] of defaults) {
      await prisma.$executeRaw`
        INSERT INTO site_settings (setting_key, setting_value)
        VALUES (${key}, ${value})
        ON DUPLICATE KEY UPDATE setting_value = setting_value
      `;
    }
  },

  async getMap(keys) {
    await this.ensureTable();
    const rows = await prisma.$queryRawUnsafe(
      `SELECT setting_key, setting_value FROM site_settings WHERE setting_key IN (${keys.map(() => '?').join(',')})`,
      ...keys
    );
    return new Map((rows || []).map((r) => [r.setting_key, r.setting_value]));
  },

  async upsertPairs(pairs) {
    await this.ensureTable();
    if (!pairs.length) return;
    await prisma.$transaction(
      pairs.map(([key, value]) =>
        prisma.$executeRaw`
          INSERT INTO site_settings (setting_key, setting_value)
          VALUES (${key}, ${String(value)})
          ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
        `
      )
    );
  },

  async getCustomerCare() {
    const map = await this.getMap([CUSTOMER_CARE_EMAIL_KEY, CUSTOMER_CARE_PHONE_KEY]);
    return {
      email: map.get(CUSTOMER_CARE_EMAIL_KEY) || DEFAULT_CUSTOMER_CARE.email,
      phone: map.get(CUSTOMER_CARE_PHONE_KEY) || DEFAULT_CUSTOMER_CARE.phone
    };
  },

  async updateCustomerCare({ email, phone }) {
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanPhone = String(phone).trim();

    await this.upsertPairs([
      [CUSTOMER_CARE_EMAIL_KEY, cleanEmail],
      [CUSTOMER_CARE_PHONE_KEY, cleanPhone]
    ]);

    return { email: cleanEmail, phone: cleanPhone };
  },

  async getWhatsAppSettings() {
    const map = await this.getMap(ALL_WHATSAPP_KEY_LIST);
    const pick = (key, envName = '') => {
      const dbVal = map.has(key) ? String(map.get(key) || '').trim() : '';
      if (dbVal) return dbVal;
      return envName ? String(process.env[envName] || '').trim() : '';
    };

    const rawAuto = map.get(WHATSAPP_KEYS.autoEnabled);
    const autoEnabled = rawAuto === undefined ? true : rawAuto !== 'false';

    return {
      autoEnabled,
      adminNumber: pick(WHATSAPP_KEYS.adminNumber, 'ADMIN_WHATSAPP_NUMBER'),
      provider: pick(WHATSAPP_KEYS.provider) || 'auto',
      phoneNumberId: pick(WHATSAPP_KEYS.phoneNumberId, 'WHATSAPP_PHONE_NUMBER_ID'),
      accessToken: pick(WHATSAPP_KEYS.accessToken, 'WHATSAPP_ACCESS_TOKEN'),
      callmebotApiKey: pick(WHATSAPP_KEYS.callmebotApiKey, 'CALLMEBOT_API_KEY'),
      webhookUrl: pick(WHATSAPP_KEYS.webhookUrl, 'WHATSAPP_WEBHOOK_URL'),
      webhookToken: pick(WHATSAPP_KEYS.webhookToken, 'WHATSAPP_WEBHOOK_TOKEN')
    };
  },

  async getWhatsAppSettingsForAdmin() {
    const cfg = await this.getWhatsAppSettings();
    return {
      autoEnabled: cfg.autoEnabled,
      adminNumber: cfg.adminNumber,
      provider: cfg.provider,
      phoneNumberId: cfg.phoneNumberId,
      webhookUrl: cfg.webhookUrl,
      hasAccessToken: Boolean(cfg.accessToken),
      hasCallmebotApiKey: Boolean(cfg.callmebotApiKey),
      hasWebhookToken: Boolean(cfg.webhookToken)
    };
  },

  async updateWhatsAppSettings(payload = {}) {
    const allowedProviders = new Set(['auto', 'cloud_api', 'callmebot', 'webhook', 'link']);
    const provider = allowedProviders.has(payload.provider) ? payload.provider : 'auto';
    const pairs = [
      [WHATSAPP_KEYS.autoEnabled, payload.autoEnabled === false ? 'false' : 'true'],
      [WHATSAPP_KEYS.adminNumber, String(payload.adminNumber || '').replace(/\D/g, '')],
      [WHATSAPP_KEYS.provider, provider],
      [WHATSAPP_KEYS.phoneNumberId, String(payload.phoneNumberId || '').trim()],
      [WHATSAPP_KEYS.webhookUrl, String(payload.webhookUrl || '').trim()]
    ];

    const secretUpdates = [
      ['accessToken', 'clearAccessToken', WHATSAPP_KEYS.accessToken],
      ['callmebotApiKey', 'clearCallmebotApiKey', WHATSAPP_KEYS.callmebotApiKey],
      ['webhookToken', 'clearWebhookToken', WHATSAPP_KEYS.webhookToken]
    ];

    for (const [field, clearField, key] of secretUpdates) {
      if (payload[clearField]) {
        pairs.push([key, '']);
      } else if (payload[field] !== undefined && String(payload[field]).trim() !== '') {
        pairs.push([key, String(payload[field]).trim()]);
      }
    }

    await this.upsertPairs(pairs);
    return this.getWhatsAppSettingsForAdmin();
  }
};

module.exports = SiteSettingModel;
