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

async function getSettings() {
  const res = await db.query('SELECT * FROM notification_settings WHERE id = 1');
  return res.rows[0] || {
    in_app_enabled: true,
    email_enabled: true,
    whatsapp_enabled: true
  };
}

async function sendEmail(to, subject, text) {
  if (!transporter || !to) return false;
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text
    });
    return true;
  } catch (err) {
    console.error('[Email Error]', err.message);
    return false;
  }
}

async function sendWhatsApp(phone, bodyText) {
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const version = process.env.WHATSAPP_API_VERSION || 'v20.0';
  if (!phoneId || !token || !phone) return false;

  const cleanPhone = phone.replace(/[^0-9]/g, '');
  if (!cleanPhone) return false;

  try {
    const resp = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body: bodyText }
      })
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
  const userRes = await db.query('SELECT email, phone, full_name FROM users WHERE id = $1', [userId]);
  if (userRes.rows.length === 0) return;
  const user = userRes.rows[0];

  let emailSent = false;
  let whatsappSent = false;

  if (settings.email_enabled) {
    emailSent = await sendEmail(user.email, `[TaskFlow] ${title}`, `Hello ${user.full_name},

${message}

— TaskFlow Manufacturing`);
  }
  if (settings.whatsapp_enabled) {
    whatsappSent = await sendWhatsApp(user.phone, `*TaskFlow Alert: ${title}*
${message}`);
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
