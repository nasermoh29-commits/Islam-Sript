import nodemailer from 'nodemailer';

function getAppBaseUrl(): string {
  const raw = process.env['APP_URL'];
  if (raw && raw !== 'MY_APP_URL') {
    return raw.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

function getTransporter() {
  const host = process.env['EMAIL_SERVER_HOST'];
  const port = Number(process.env['EMAIL_SERVER_PORT'] || '587');
  const user = process.env['EMAIL_SERVER_USER'];
  const pass = process.env['EMAIL_SERVER_PASSWORD'];

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

function wrapIslamScriptEmail(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#0B0A08;color:#F5ECD7;font-family:Georgia,'Times New Roman',serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0B0A08;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#14110D;border:1px solid #4A3919;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 20px;text-align:center;border-bottom:1px solid #2D2415;background:linear-gradient(180deg,#1A150E 0%,#14110D 100%);">
                <div style="font-size:28px;font-weight:700;letter-spacing:0.06em;color:#F2D58A;font-family:Georgia,serif;">
                  Islam <span style="color:#D4A64A;font-style:italic;">Script</span>
                </div>
                <div style="margin-top:6px;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#C8B692;">
                  Read. Listen. Reflect.
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;color:#F5ECD7;font-size:15px;line-height:1.65;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;text-align:center;border-top:1px solid #2D2415;background-color:#100D0A;color:#A6977A;font-size:12px;">
                <div style="color:#D4A64A;font-family:Georgia,serif;margin-bottom:4px;">
                  Illuminating Hearts and Minds Through Knowledge
                </div>
                <div>Islam Script: Read. Listen. Reflect.</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  token: string;
  code: string;
}): Promise<{ delivered: boolean }> {
  const appUrl = getAppBaseUrl();
  const verifyLink = `${appUrl}/verify-email?token=${encodeURIComponent(params.token)}`;
  const safeName = params.name.replace(/[<>&"]/g, '');

  const html = wrapIslamScriptEmail(
    'Islam Script — Verify your email',
    `
    <h1 style="margin:0 0 16px;font-size:22px;font-family:Georgia,serif;color:#F2D58A;">Assalamu Alaikum, ${safeName}</h1>
    <p style="margin:0 0 18px;color:#E6DAC1;">
      Thank you for joining <strong>Islam Script</strong>. Please verify your email address to activate your library account, save works, bookmark chapters, and keep private study notes.
    </p>
    <div style="text-align:center;margin:28px 0;">
      <a href="${verifyLink}" style="display:inline-block;padding:13px 28px;background:linear-gradient(135deg,#D4A64A 0%,#F2D58A 100%);color:#0B0A08;font-weight:700;text-decoration:none;border-radius:6px;font-size:15px;">
        Verify my email
      </a>
    </div>
    <p style="margin:0 0 10px;color:#C8B692;font-size:13px;">
      Or enter this 6-digit verification code on the verification page (expires in 15 minutes):
    </p>
    <div style="text-align:center;margin:16px 0 24px;padding:14px;background-color:#0B0A08;border:1px solid #4A3919;border-radius:6px;font-size:28px;font-weight:700;letter-spacing:0.35em;color:#F2D58A;font-family:monospace;">
      ${params.code}
    </div>
    <p style="margin:0;color:#8F8166;font-size:12px;">
      The verification link expires in 24 hours. If you did not create an Islam Script account, you may safely ignore this message.
    </p>
    `,
  );

  const transporter = getTransporter();
  if (!transporter) {
    return { delivered: false };
  }

  const from = process.env['EMAIL_FROM'] || 'Islam Script <no-reply@islamscript.org>';
  await transporter.sendMail({
    from,
    to: params.to,
    subject: 'Islam Script — Verify your email address',
    html,
    text: `Islam Script: Read. Listen. Reflect.\n\nVerify your email: ${verifyLink}\nOr enter code: ${params.code}`,
  });

  return { delivered: true };
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  token: string;
}): Promise<{ delivered: boolean }> {
  const appUrl = getAppBaseUrl();
  const resetLink = `${appUrl}/reset-password?token=${encodeURIComponent(params.token)}`;
  const safeName = params.name.replace(/[<>&"]/g, '');

  const html = wrapIslamScriptEmail(
    'Islam Script — Reset your password',
    `
    <h1 style="margin:0 0 16px;font-size:22px;font-family:Georgia,serif;color:#F2D58A;">Password Reset Request</h1>
    <p style="margin:0 0 18px;color:#E6DAC1;">
      Hello ${safeName}, we received a request to reset the password for your <strong>Islam Script</strong> account. Click the button below to choose a new password.
    </p>
    <div style="text-align:center;margin:28px 0;">
      <a href="${resetLink}" style="display:inline-block;padding:13px 28px;background:linear-gradient(135deg,#D4A64A 0%,#F2D58A 100%);color:#0B0A08;font-weight:700;text-decoration:none;border-radius:6px;font-size:15px;">
        Reset Password
      </a>
    </div>
    <p style="margin:0;color:#8F8166;font-size:12px;">
      This single-use link expires in 1 hour. If you did not request a password reset, no action is needed.
    </p>
    `,
  );

  const transporter = getTransporter();
  if (!transporter) {
    return { delivered: false };
  }

  const from = process.env['EMAIL_FROM'] || 'Islam Script <no-reply@islamscript.org>';
  await transporter.sendMail({
    from,
    to: params.to,
    subject: 'Islam Script — Password reset link',
    html,
    text: `Islam Script — Reset your password (valid for 1 hour): ${resetLink}`,
  });

  return { delivered: true };
}

export async function sendContactNotificationEmail(params: {
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<{ delivered: boolean }> {
  const recipient = process.env['CONTACT_RECIPIENT_EMAIL'] || process.env['ADMIN_EMAIL'] || 'mohammedalamrani@gmail.com';
  const safeName = params.senderName.replace(/[<>&"]/g, '');
  const safeEmail = params.senderEmail.replace(/[<>&"]/g, '');
  const safeSubject = params.subject.replace(/[<>&"]/g, '');
  const safeMessage = params.message.replace(/[<>&"]/g, '').replace(/\n/g, '<br/>');

  const html = wrapIslamScriptEmail(
    'Islam Script — New Contact Message',
    `
    <h1 style="margin:0 0 14px;font-size:20px;font-family:Georgia,serif;color:#F2D58A;">New Contact Inquiry</h1>
    <p style="margin:0 0 8px;color:#C8B692;"><strong>From:</strong> ${safeName} (${safeEmail})</p>
    <p style="margin:0 0 16px;color:#C8B692;"><strong>Subject:</strong> ${safeSubject}</p>
    <div style="padding:16px;background-color:#0B0A08;border:1px solid #3A2E1A;border-radius:6px;color:#F5ECD7;">
      ${safeMessage}
    </div>
    `,
  );

  const transporter = getTransporter();
  if (!transporter) {
    return { delivered: false };
  }

  const from = process.env['EMAIL_FROM'] || 'Islam Script <no-reply@islamscript.org>';
  await transporter.sendMail({
    from,
    to: recipient,
    replyTo: params.senderEmail,
    subject: `[Islam Script Contact] ${params.subject}`,
    html,
  });

  return { delivered: true };
}
