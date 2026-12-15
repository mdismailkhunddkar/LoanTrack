const nodemailer = require('nodemailer');
const env = require('../config/env');
const AppError = require('../utils/AppError');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSmtpConfigured(smtpConfig = env.smtp) {
  return Boolean(
    smtpConfig &&
      String(smtpConfig.host || '').trim() &&
      Number.isInteger(Number(smtpConfig.port)) &&
      Number(smtpConfig.port) > 0 &&
      String(smtpConfig.user || '').trim() &&
      String(smtpConfig.pass || '').trim()
  );
}

function createSmtpTransport(smtpConfig = env.smtp) {
  return nodemailer.createTransport({
    host: smtpConfig.host,
    port: Number(smtpConfig.port),
    secure: Boolean(smtpConfig.secure),
    auth: {
      user: smtpConfig.user,
      pass: smtpConfig.pass,
    },
  });
}

function buildLoanReminderMessage({ recipientEmail, recipientName, loan }) {
  const directionText =
    loan.type === 'LENT' ? 'LENT (Money Owed to You)' : 'BORROWED (Money You Owe)';
  const dueDateText = loan.dueDate || 'Not set';
  const overdueLine = loan.isOverdue
    ? `OVERDUE (${loan.daysOverdue} day(s) overdue)`
    : loan.status;

  const subject = loan.isOverdue
    ? `[LoanTrack OVERDUE Reminder] ${loan.type} - ${loan.contactName} (${loan.remainingBalance})`
    : `[LoanTrack Reminder] ${loan.type} - ${loan.contactName} (${loan.remainingBalance})`;

  const text = [
    `Hello ${recipientName},`,
    '',
    'Here is your LoanTrack loan reminder:',
    `- Contact: ${loan.contactName}`,
    `- Direction: ${directionText}`,
    `- Outstanding Balance: ${loan.remainingBalance}`,
    `- Due Date: ${dueDateText}`,
    `- Status: ${overdueLine}`,
    loan.notes ? `- Notes: ${loan.notes}` : null,
    '',
    'This reminder was sent to your registered LoanTrack email address.',
  ]
    .filter((line) => line !== null)
    .join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.5;">
      <h2 style="margin-bottom: 8px; color: #0f2942;">LoanTrack Loan Reminder</h2>
      <p>Hello ${escapeHtml(recipientName)},</p>
      <p>Here are the current details for your loan record:</p>
      <table style="border-collapse: collapse; width: 100%; max-width: 520px;">
        <tr><td style="padding: 6px 0; font-weight: bold;">Contact:</td><td>${escapeHtml(loan.contactName)}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: bold;">Direction:</td><td>${escapeHtml(directionText)}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: bold;">Outstanding Balance:</td><td>${escapeHtml(loan.remainingBalance)}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: bold;">Due Date:</td><td>${escapeHtml(dueDateText)}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: bold;">Status:</td><td>${
          loan.isOverdue
            ? `<strong style="color: #b91c1c;">${escapeHtml(overdueLine)}</strong>`
            : escapeHtml(overdueLine)
        }</td></tr>
        ${loan.notes ? `<tr><td style="padding: 6px 0; font-weight: bold;">Notes:</td><td>${escapeHtml(loan.notes)}</td></tr>` : ''}
      </table>
      <p style="margin-top: 16px; font-size: 12px; color: #6b7280;">
        Sent to your registered LoanTrack email (${escapeHtml(recipientEmail)}).
      </p>
    </div>
  `.trim();

  return {
    to: recipientEmail,
    subject,
    text,
    html,
  };
}

async function sendLoanReminderEmail({ recipientEmail, recipientName, loan, smtpConfig = env.smtp }) {
  if (!isSmtpConfigured(smtpConfig)) {
    throw new AppError(
      'Email reminders are not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS environment variables.',
      503
    );
  }

  const transporter = createSmtpTransport(smtpConfig);
  const message = buildLoanReminderMessage({ recipientEmail, recipientName, loan });
  const fromAddress = String(smtpConfig.from || '').trim() || smtpConfig.user;

  try {
    const info = await transporter.sendMail({
      from: fromAddress,
      ...message,
    });
    return {
      messageId: info && info.messageId ? info.messageId : null,
      recipientEmail,
    };
  } catch (err) {
    const reason = err && err.message ? err.message : 'SMTP transport error';
    throw new AppError(`Failed to send email reminder: ${reason}`, 502);
  }
}

module.exports = {
  isSmtpConfigured,
  createSmtpTransport,
  buildLoanReminderMessage,
  sendLoanReminderEmail,
};

