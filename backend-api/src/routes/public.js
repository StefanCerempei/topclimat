// API-ul public al site-ului: catalog, disponibilitate, comenzi, programări, mesaje.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { pool } from '../db.js';
import { listProducts, getProductBySlug, relatedProducts } from '../products.js';
import { availability, bookingWindow, slotProblem } from '../slots.js';
import { listServices, serviceByCode, estimateFor, installationPrice } from '../services.js';
import { getSettings, phoneLabel } from '../settings.js';
import { orderSchema, bookingSchema, contactSchema, parseBody } from '../validation.js';
import { upsertCustomer, addActivity, withTransaction } from '../customers.js';
import { newCode } from '../text.js';
import { isValidDate } from '../time.js';
import { notifyNewOrder, notifyNewBooking, notifyContactMessage } from '../emails.js';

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

// Tot ce are nevoie site-ul la pornire: datele firmei, textele editate, serviciile, prețul montajului
router.get('/site', async (_req, res) => {
    const s = await getSettings();
    res.set('Cache-Control', 'no-cache');
    res.json({
        company: { ...s.company, notifyEmail: undefined, phoneLabel: phoneLabel(s.company.phone) },
        content: s.content,
        pricing: s.pricing,
        slotHours: s.schedule.slotHours,
        services: await listServices()
    });
});

router.get('/services', async (_req, res) => {
    res.json({ services: await listServices(), window: await bookingWindow() });
});

// Pozele încărcate din panou (stau în baza de date)
router.get('/images/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(404).end();
    const [rows] = await pool.query('SELECT mime, bytes FROM images WHERE id = ?', [id]);
    if (!rows[0]) return res.status(404).end();
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(rows[0].mime).send(rows[0].bytes);
});

router.get('/products', async (req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    res.json(await listProducts(req.query));
});

router.get('/products/:slug', async (req, res) => {
    const product = await getProductBySlug(req.params.slug);
    if (!product) return res.status(404).json({ error: 'Produsul nu există.' });
    res.json({ product, related: await relatedProducts(product), installationMdl: await installationPrice(product.btu) });
});

router.get('/availability', async (req, res) => {
    const { from, to } = req.query;
    if (!isValidDate(from) || !isValidDate(to) || from > to) return res.status(400).json({ error: 'Interval invalid.' });
    res.set('Cache-Control', 'no-store');
    res.json({ days: await availability(from, to), window: await bookingWindow() });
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
    let installationMdl = 0;
    if (data.withInstallation) for (const i of items) installationMdl += (await installationPrice(i.btu)) * i.qty;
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
    const service = await serviceByCode(data.service);
    if (!service || !service.active) return res.status(400).json({ error: 'Serviciul ales nu mai este disponibil.' });
    const estimateMdl = estimateFor(service, data.units);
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
            await addActivity(conn, customerId, 'booking', `Programare de pe site: ${service.nameRo}${data.units > 1 ? ` × ${data.units}` : ''}, ${data.day} ora ${data.slot}`, { refCode: code });
            return code;
        });
        notifyNewBooking({ code, ...data, estimateMdl, serviceRo: service.nameRo, serviceRu: service.nameRu });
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
