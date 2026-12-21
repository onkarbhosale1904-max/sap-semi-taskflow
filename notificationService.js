const nodemailer = require('nodemailer');
const db = require('../config/db');

let transporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

function normalizePhone(phone) {
  if (!phone) return '';
  let digits = String(phone).replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  return digits;
}

function cleanTemplateParam(value) {
  return String(value || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 1000) || '-';
}

async function getSettings() {
  const res = await db.query('SELECT * FROM notification_settings WHERE id = 1');
  return res.rows[0] || {
    in_app_enabled: true,
    email_enabled: true,
    whatsapp_enabled: true
  };
}

async function sendEmail(to, subject, text) {
  const recipient = String(to || '').trim();
  if (!transporter || !recipient) return false;
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: recipient,
      subject,
      text
    });
    return true;
  } catch (err) {
    console.error('[Email Error]', err.message);
    return false;
  }
}

async function sendWhatsApp(phone, title, bodyText, employeeLabel) {
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const version = process.env.WHATSAPP_API_VERSION || 'v20.0';
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG || 'en';
  if (!phoneId || !token || !phone) return false;

  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone) return false;

  const payload = templateName
    ? {
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLang },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: cleanTemplateParam(employeeLabel) },
                { type: 'text', text: cleanTemplateParam(title) },
                { type: 'text', text: cleanTemplateParam(bodyText) }
              ]
            }
          ]
        }
      }
    : {
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body: `*SAP SEMI TaskFlow: ${title}*\nFor: ${employeeLabel}\n${bodyText}` }
      };

  try {
    const resp = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) {
      const errBody = await resp.text();
      console.error('[WhatsApp API Error]', resp.status, errBody);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[WhatsApp Network Error]', err.message);
    return false;
  }
}

async function dispatchNotification({ userId, taskId, eventType, title, message }) {
  const settings = await getSettings();
  const userRes = await db.query(
    'SELECT employee_code, email, phone, full_name FROM users WHERE id = $1',
    [userId]
  );
  if (userRes.rows.length === 0) return;
  const user = userRes.rows[0];
  const employeeLabel = user.employee_code
    ? `${user.full_name} (${user.employee_code})`
    : user.full_name;

  let emailSent = false;
  let whatsappSent = false;

  if (settings.email_enabled) {
    emailSent = await sendEmail(
      user.email,
      `[SAP SEMI TaskFlow] ${title} - ${employeeLabel}`,
      `Hello ${employeeLabel},\n\n${message}\n\n— SAP SEMI TaskFlow`
    );
  }
  if (settings.whatsapp_enabled) {
    whatsappSent = await sendWhatsApp(user.phone, title, message, employeeLabel);
  }

  if (settings.in_app_enabled) {
    await db.query(
      `INSERT INTO notifications (user_id, task_id, event_type, title, message, email_sent, whatsapp_sent)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId, taskId || null, eventType, title, message, emailSent, whatsappSent]
    );
  }
}

module.exports = { dispatchNotification, getSettings };
