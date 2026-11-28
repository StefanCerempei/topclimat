// API-ul public al site-ului: catalog, disponibilitate, comenzi, programări, mesaje.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { pool } from '../db.js';
import { listProducts, getProductBySlug, relatedProducts } from '../products.js';
import { availability, bookingWindow, slotProblem } from '../slots.js';
import { SERVICES, SERVICE_NAMES_RO, estimateFor, installationPrice } from '../services.js';
import { orderSchema, bookingSchema, contactSchema, parseBody } from '../validation.js';
import { upsertCustomer, addActivity, withTransaction } from '../customers.js';
import { newCode } from '../text.js';
import { isValidDate } from '../time.js';
import { notifyNewOrder, notifyNewBooking, notifyContactMessage } from '../emails.js';
import { config } from '../config.js';

const router = Router();

// Formularele publice: limită ca să nu poată fi inundate de roboți
const formLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Prea multe cereri. Încearcă din nou peste câteva minute.' }
});

const SLOT_ERRORS = {
    outside_window: 'Data aleasă nu mai e disponibilă pentru programare.',
    no_such_slot: 'Ora aleasă nu există în programul nostru.',
    blocked: 'Ora aleasă nu mai e disponibilă.',
    taken: 'Ora aleasă tocmai a fost ocupată. Alege altă oră.'
};

router.get('/services', (_req, res) => {
    res.json({ services: SERVICES, window: bookingWindow(), teams: config.bookingTeams });
});

router.get('/products', async (req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    res.json(await listProducts(req.query));
});

router.get('/products/:slug', async (req, res) => {
    const product = await getProductBySlug(req.params.slug);
    if (!product) return res.status(404).json({ error: 'Produsul nu există.' });
    res.json({ product, related: await relatedProducts(product), installationMdl: installationPrice(product.btu) });
});

router.get('/availability', async (req, res) => {
    const { from, to } = req.query;
    if (!isValidDate(from) || !isValidDate(to) || from > to) return res.status(400).json({ error: 'Interval invalid.' });
    res.set('Cache-Control', 'no-store');
    res.json({ days: await availability(from, to), window: bookingWindow() });
});

router.post('/orders', formLimiter, async (req, res) => {
    const data = parseBody(orderSchema, req, res);
    if (!data) return;
    if ((data.installDay || data.installSlot) && !(data.installDay && data.installSlot && data.withInstallation)) {
        return res.status(400).json({ error: 'Alege și ziua, și ora montajului.' });
    }

    // Prețurile vin din baza de date, nu din browser
    const ids = [...new Set(data.items.map((i) => i.productId))];
    const [rows] = await pool.query(`SELECT * FROM products WHERE active = 1 AND id IN (${ids.map(() => '?').join(',')})`, ids);
    const byId = new Map(rows.map((r) => [r.id, r]));
    if (byId.size !== ids.length) return res.status(409).json({ error: 'Unele produse nu mai sunt disponibile. Reîncarcă pagina.' });

    const items = data.items.map((i) => {
        const p = byId.get(i.productId);
        return {
            productId: p.id,
            title: [p.brand, p.series, p.model].filter(Boolean).join(' '),
            btu: p.btu,
            qty: i.qty,
            unitPriceMdl: p.price_mdl
        };
    });
    const productsMdl = items.reduce((s, i) => s + i.unitPriceMdl * i.qty, 0);
    const installationMdl = data.withInstallation ? items.reduce((s, i) => s + installationPrice(i.btu) * i.qty, 0) : 0;
    const totalMdl = productsMdl + installationMdl;
    const units = items.reduce((s, i) => s + i.qty, 0);

    try {
        const result = await withTransaction(async (conn) => {
            const customerId = await upsertCustomer(conn, { ...data.customer, address: data.address, lang: data.lang });
            const code = newCode('TC');
            const [ins] = await conn.query(
                `INSERT INTO orders (code, customer_id, with_installation, address, customer_notes, products_mdl, installation_mdl, total_mdl, lang)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [code, customerId, data.withInstallation ? 1 : 0, data.address, data.notes, productsMdl, installationMdl, totalMdl, data.lang]
            );
            for (const i of items) {
                await conn.query('INSERT INTO order_items (order_id, product_id, title, btu, qty, unit_price_mdl) VALUES (?, ?, ?, ?, ?, ?)', [
                    ins.insertId,
                    i.productId,
                    i.title,
                    i.btu,
                    i.qty,
                    i.unitPriceMdl
                ]);
            }
            let booking = null;
            if (data.installDay) {
                const problem = await slotProblem(conn, data.installDay, data.installSlot);
                if (problem) {
                    const err = new Error(SLOT_ERRORS[problem]);
                    err.status = 409;
                    err.code = 'SLOT_UNAVAILABLE';
                    throw err;
                }
                const bCode = newCode('LU');
                await conn.query(
                    `INSERT INTO bookings (code, customer_id, order_id, service, units, day, slot, address, estimate_mdl, customer_notes, lang)
                     VALUES (?, ?, ?, 'installation', ?, ?, ?, ?, ?, ?, ?)`,
                    [bCode, customerId, ins.insertId, units, data.installDay, data.installSlot, data.address, installationMdl, data.notes, data.lang]
                );
                booking = { code: bCode, day: data.installDay, slot: data.installSlot };
            }
            await addActivity(conn, customerId, 'order', `Comandă de pe site: ${items.map((i) => `${i.title} × ${i.qty}`).join(', ')} — ${totalMdl} lei`, {
                refCode: code
            });
            return { code, booking };
        });

        notifyNewOrder({ ...result, customer: data.customer, address: data.address, items, withInstallation: data.withInstallation, installationMdl, totalMdl, notes: data.notes, lang: data.lang });
        res.status(201).json({ code: result.code, booking: result.booking, totalMdl, productsMdl, installationMdl });
    } catch (err) {
        if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
        throw err;
    }
});

router.post('/bookings', formLimiter, async (req, res) => {
    const data = parseBody(bookingSchema, req, res);
    if (!data) return;
    const estimateMdl = estimateFor(data.service, data.units);
    try {
        const code = await withTransaction(async (conn) => {
            const problem = await slotProblem(conn, data.day, data.slot);
            if (problem) {
                const err = new Error(SLOT_ERRORS[problem]);
                err.status = 409;
                err.code = 'SLOT_UNAVAILABLE';
                throw err;
            }
            const customerId = await upsertCustomer(conn, { ...data.customer, address: data.address, lang: data.lang });
            const code = newCode('LU');
            await conn.query(
                `INSERT INTO bookings (code, customer_id, service, units, day, slot, address, estimate_mdl, customer_notes, lang)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [code, customerId, data.service, data.units, data.day, data.slot, data.address, estimateMdl, data.notes, data.lang]
            );
            await addActivity(conn, customerId, 'booking', `Programare de pe site: ${SERVICE_NAMES_RO[data.service]}${data.units > 1 ? ` × ${data.units}` : ''}, ${data.day} ora ${data.slot}`, { refCode: code });
            return code;
        });
        notifyNewBooking({ code, ...data, estimateMdl });
        res.status(201).json({ code, day: data.day, slot: data.slot, estimateMdl });
    } catch (err) {
        if (err.status) return res.status(err.status).json({ error: err.message, code: err.code });
        throw err;
    }
});

router.post('/contact', formLimiter, async (req, res) => {
    const data = parseBody(contactSchema, req, res);
    if (!data) return;
    await withTransaction(async (conn) => {
        const customerId = await upsertCustomer(conn, { fullName: data.fullName, phone: data.phone, lang: data.lang, source: 'contact' });
        await addActivity(conn, customerId, 'message', data.message);
    });
    notifyContactMessage(data);
    res.status(201).json({ ok: true });
});

export default router;
