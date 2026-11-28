// Trimiterea emailurilor (confirmări pentru clienți, alerte pentru firmă).
//
// Se activează doar dacă SMTP_HOST, SMTP_USER și SMTP_PASS sunt setate.
// Fără ele, aplicația merge normal, doar că nu trimite emailuri.
//
// Hostinger (domeniu): SMTP_HOST=smtp.hostinger.com SMTP_PORT=465 SMTP_PASS=<parola căsuței de email>

import nodemailer from 'nodemailer';

const host = process.env.SMTP_HOST?.trim();
const user = process.env.SMTP_USER?.trim();
const pass = process.env.SMTP_PASS?.replace(/\s+/g, '');
const port = Number(process.env.SMTP_PORT) || 465;

export const mailEnabled = Boolean(host && user && pass);

export const mailSettings = {
    from: process.env.MAIL_FROM?.trim() || (user ? `Top Climat MD <${user}>` : null),
    notifyTo: process.env.ORDER_NOTIFY_EMAIL?.trim() || user || null
};

const transporter = mailEnabled
    ? nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user, pass },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 15000
      })
    : null;

export async function verifyMailer() {
    if (!transporter) {
        console.log('[topclimat] Email dezactivat (lipsesc SMTP_HOST / SMTP_USER / SMTP_PASS).');
        return;
    }
    try {
        await transporter.verify();
        console.log(`[topclimat] Email activ prin ${host}:${port} ca ${user}.`);
    } catch (err) {
        console.error(`[topclimat] Email: conectarea la ${host}:${port} a eșuat — ${err.code || ''} ${err.message}`);
    }
}

/** Trimite un email; nu aruncă niciodată (o eroare de email nu strică o comandă deja salvată). */
export async function sendMail({ to, subject, html, text }) {
    if (!transporter || !to) return false;
    try {
        await transporter.sendMail({ from: mailSettings.from, to, subject, html, text });
        return true;
    } catch (err) {
        console.error(`[topclimat] Email către ${to} nu a plecat: ${err.code || ''} ${err.message}`);
        return false;
    }
}
