import type { EmailPayload } from "./types.js";

import nodemailer from "nodemailer";

async function sendTestEmail(payload: EmailPayload): Promise<void> {
  // Generate temporary Ethereal credentials
  const testAccount = await nodemailer.createTestAccount();

  // Configure SMTP transporter
  const transporter = nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });

  const info = await transporter.sendMail({
    from: '"My App" <test@example.com>',
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html
  });

  console.log("Message sent:", info.messageId);

  console.log("Preview URL:", nodemailer.getTestMessageUrl(info));
}

// sendTestEmail().catch(console.error);
export default sendTestEmail;
