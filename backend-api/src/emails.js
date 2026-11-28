// Emailurile aplicației. Toate funcțiile rulează „în fundal” (nu blochează răspunsul la client).
// Datele firmei (telefon, email, adresa pentru alerte) vin din Setări.
import { sendMail, mailSettings } from './mailer.js';
import { config } from './config.js';
import { getSetting, phoneLabel } from './settings.js';
import { escapeHtml as e, formatMdPhone } from './text.js';

const lei = (n) => `${Number(n).toLocaleString('ro-MD').replace(/,/g, ' ')} lei`;
const fmtDay = (day, lang) =>
    new Date(`${day}T12:00:00Z`).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'ro-RO', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC'
    });

async function company() {
    const c = await getSetting('company');
    return { ...c, notifyTo: c.notifyEmail || mailSettings.notifyTo };
}

function layout(c, title, bodyHtml) {
    return `<!doctype html><html><body style="margin:0;background:#f3f6f9;font-family:Arial,sans-serif;color:#0f2030">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#fff;border-radius:14px;padding:28px;border:1px solid #e3e9ef">
<div style="font-weight:700;font-size:18px;color:#0a6fb8;margin-bottom:18px">${e(c.name)}</div>
<h1 style="font-size:20px;margin:0 0 14px">${e(title)}</h1>
${bodyHtml}
</div>
<p style="font-size:12px;color:#6b7c8c;text-align:center;margin-top:16px">${e(c.name)} · ${e(c.addressRo)} · ${e(phoneLabel(c.phone))} · ${e(c.email)}</p>
</div></body></html>`;
}

const row = (k, v) => `<tr><td style="padding:6px 12px 6px 0;color:#6b7c8c;vertical-align:top">${e(k)}</td><td style="padding:6px 0">${v}</td></tr>`;
const table = (rows) => `<table style="border-collapse:collapse;font-size:14px;width:100%">${rows.join('')}</table>`;
const adminLink = (path) => (config.appUrl ? `<p><a href="${config.appUrl}${path}" style="color:#0a6fb8">Deschide în panou →</a></p>` : '');

const background = (fn) => fn().catch((err) => console.error('[topclimat] Email:', err.message));

export function notifyNewOrder(order) {
    background(async () => {
        const c = await company();
        const items = order.items.map((i) => `${e(i.title)} × ${i.qty} — ${lei(i.unitPriceMdl * i.qty)}`).join('<br>');
        const rows = [
            row('Client', `${e(order.customer.fullName)}<br>${e(formatMdPhone(order.customer.phone))}${order.customer.email ? `<br>${e(order.customer.email)}` : ''}`),
            row('Adresă', e(order.address)),
            row('Produse', items),
            row('Montaj', order.withInstallation ? lei(order.installationMdl) : 'nu'),
            row('Total', `<b>${lei(order.totalMdl)}</b>`)
        ];
        if (order.booking) rows.push(row('Montaj programat', `${fmtDay(order.booking.day, 'ro')}, ${order.booking.slot}`));
        if (order.notes) rows.push(row('Mențiuni', e(order.notes)));
        await sendMail({
            to: c.notifyTo,
            subject: `Comandă nouă ${order.code} — ${lei(order.totalMdl)}`,
            html: layout(c, `Comandă nouă ${order.code}`, table(rows) + adminLink(`/admin/comenzi/${order.code}`))
        });

        if (order.customer.email) {
            const ru = order.lang === 'ru';
            await sendMail({
                to: order.customer.email,
                subject: ru ? `Ваш заказ ${order.code} принят — ${c.name}` : `Comanda ${order.code} a fost primită — ${c.name}`,
                html: layout(
                    c,
                    ru ? 'Спасибо за заказ!' : 'Mulțumim pentru comandă!',
                    `<p>${ru ? 'Мы позвоним вам в ближайшее время, чтобы подтвердить детали.' : 'Vă sunăm în scurt timp pentru confirmarea detaliilor.'}</p>` +
                        table([
                            row(ru ? 'Номер заказа' : 'Nr. comenzii', `<b>${e(order.code)}</b>`),
                            row(ru ? 'Товары' : 'Produse', items),
                            row(ru ? 'Итого' : 'Total', `<b>${lei(order.totalMdl)}</b>`),
                            row(ru ? 'Оплата' : 'Plata', ru ? 'при доставке / монтаже' : 'la livrare / montaj')
                        ])
                )
            });
        }
    });
}

export function notifyNewBooking(b) {
    background(async () => {
        const c = await company();
        await sendMail({
            to: c.notifyTo,
            subject: `Programare nouă ${b.code}: ${b.serviceRo}, ${b.day} ${b.slot}`,
            html: layout(
                c,
                `Programare nouă ${b.code}`,
                table([
                    row('Serviciu', `${e(b.serviceRo)} × ${b.units}`),
                    row('Când', `${fmtDay(b.day, 'ro')}, ora ${b.slot}`),
                    row('Client', `${e(b.customer.fullName)}<br>${e(formatMdPhone(b.customer.phone))}`),
                    row('Adresă', e(b.address)),
                    row('Estimare', b.estimateMdl ? `de la ${lei(b.estimateMdl)}` : 'gratuit'),
                    ...(b.notes ? [row('Mențiuni', e(b.notes))] : [])
                ]) + adminLink(`/admin/programari?cod=${b.code}`)
            )
        });

        if (b.customer.email) {
            const ru = b.lang === 'ru';
            await sendMail({
                to: b.customer.email,
                subject: ru ? `Запись ${b.code} принята — ${c.name}` : `Programarea ${b.code} a fost primită — ${c.name}`,
                html: layout(
                    c,
                    ru ? 'Вы записаны!' : 'Programarea a fost înregistrată!',
                    `<p>${ru ? 'Мастер позвонит вам перед выездом.' : 'Tehnicianul vă sună înainte de deplasare.'}</p>` +
                        table([
                            row(ru ? 'Услуга' : 'Serviciu', e(ru ? b.serviceRu : b.serviceRo)),
                            row(ru ? 'Когда' : 'Când', `${fmtDay(b.day, b.lang)}, ${b.slot}`),
                            row(ru ? 'Адрес' : 'Adresă', e(b.address)),
                            row(ru ? 'Номер' : 'Cod', `<b>${e(b.code)}</b>`)
                        ])
                )
            });
        }
    });
}

export function notifyContactMessage(m) {
    background(async () => {
        const c = await company();
        await sendMail({
            to: c.notifyTo,
            subject: `Mesaj nou de pe site — ${m.fullName}`,
            html: layout(
                c,
                'Mesaj nou de pe site',
                table([row('Nume', e(m.fullName)), row('Telefon', e(formatMdPhone(m.phone))), row('Mesaj', e(m.message).replace(/\n/g, '<br>'))])
            )
        });
    });
}
