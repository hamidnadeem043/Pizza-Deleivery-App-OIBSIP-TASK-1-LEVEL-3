const nodemailer = require('nodemailer');

let transporter = null;

const getTransporter = async () => {
  if (transporter) return transporter;

  const hasSmtpConfig =
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS;

  if (hasSmtpConfig) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT),
      secure: parseInt(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    console.log('Using configured SMTP mail transporter');
  } else {
    // Zero-config fallback: generate Ethereal Email test account
    try {
      console.log('Generating fallback SMTP testing account (Ethereal)...');
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      console.log(`Fallback SMTP account created:`);
      console.log(`User: ${testAccount.user}`);
      console.log(`Pass: ${testAccount.pass}`);
    } catch (err) {
      console.error('Failed to create Ethereal Email account. Falling back to console-logging emails only:', err.message);
      // Fail-safe mock transporter that just logs to terminal
      transporter = {
        sendMail: async (options) => {
          console.log('\n--- MOCK EMAIL SENT ---');
          console.log(`To: ${options.to}`);
          console.log(`Subject: ${options.subject}`);
          console.log(`Body:\n${options.text || options.html}`);
          console.log('-----------------------\n');
          return { messageId: 'mock-id-' + Math.random() };
        }
      };
    }
  }
  return transporter;
};

const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const mailTransporter = await getTransporter();
    const info = await mailTransporter.sendMail({
      from: `"Pizza Delivery Application" <noreply@pizzadelivery.com>`,
      to,
      subject,
      text,
      html,
    });

    console.log(`Email successfully dispatched: ${info.messageId}`);
    
    // If using Ethereal, print the test preview URL
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`\n📬 [TEST EMAIL SENT] View message preview at: ${previewUrl}\n`);
    }
    return info;
  } catch (error) {
    console.error(`Error delivering email notification: ${error.message}`);
    return null;
  }
};

module.exports = { sendEmail };
