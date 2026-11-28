// Panoul de administrare / CRM: comenzi, lucrări, clienți, produse, tehnicieni, program.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireStaff, requireAdmin } from '../auth.js';
import {
    parseBody,
    productSchema,
    orderUpdateSchema,
    bookingUpdateSchema,
    customerUpdateSchema,
    adminCustomerSchema,
    activitySchema,
    technicianSchema,
    blockSchema
} from '../validation.js';
import { toProductDto } from '../products.js';
import { addActivity, promoteToClient, withTransaction, upsertCustomer } from '../customers.js';
import { slugify, newCode } from '../text.js';
import { availability, blockedSlots, slotProblem, slotsForDay, scheduleSettings } from '../slots.js';
import { businessToday, addDays, isValidDate, daysBetween } from '../time.js';
import { serviceNames, listServices } from '../services.js';
import { getSettings, saveSetting, DEFAULTS } from '../settings.js';
import { config } from '../config.js';

const router = Router();
router.use(requireStaff);

const by = (req) => req.user.fullName || req.user.email;

const ORDER_STATUS_RO = { new: 'nouă', confirmed: 'confirmată', delivered: 'livrată', completed: 'finalizată', cancelled: 'anulată' };
const BOOKING_STATUS_RO = { new: 'nouă', confirmed: 'confirmată', in_progress: 'în lucru', done: 'efectuată', cancelled: 'anulată' };

// ---------- Tablou de bord ----------

router.get('/stats', async (_req, res) => {
    const today = businessToday();
    const monthStart = `${today.slice(0, 7)}-01`;
    const [[orders]] = await pool.query(
        `SELECT SUM(status = 'new') AS newOrders,
                SUM(status IN ('confirmed','delivered')) AS openOrders,
                COALESCE(SUM(CASE WHEN status = 'completed' AND updated_at >= ? THEN total_mdl END), 0) AS revenueMonth,
                COALESCE(SUM(CASE WHEN status <> 'cancelled' AND created_at >= ? THEN total_mdl END), 0) AS salesMonth
         FROM orders`,
        [monthStart, monthStart]
    );
    const [[bookings]] = await pool.query(
        `SELECT SUM(status = 'new') AS newBookings,
                SUM(day = ? AND status <> 'cancelled') AS today,
                SUM(day BETWEEN ? AND ? AND status <> 'cancelled') AS week
         FROM bookings`,
        [today, today, addDays(today, 6)]
    );
    const [[customers]] = await pool.query(
        "SELECT COUNT(*) AS total, SUM(stage = 'lead') AS leads, SUM(created_at >= ?) AS newMonth FROM customers",
        [monthStart]
    );
    const [upcoming] = await pool.query(
        `SELECT b.code, b.service, b.units, b.day, b.slot, b.status, b.address, c.full_name, c.phone, t.full_name AS technician
         FROM bookings b JOIN customers c ON c.id = b.customer_id LEFT JOIN technicians t ON t.id = b.technician_id
         WHERE b.day BETWEEN ? AND ? AND b.status IN ('new','confirmed','in_progress')
         ORDER BY b.day, b.slot LIMIT 12`,
        [today, addDays(today, 6)]
    );
    const [recent] = await pool.query(
        `SELECT a.kind, a.body, a.ref_code, a.created_at, c.id AS customer_id, c.full_name
         FROM activities a JOIN customers c ON c.id = a.customer_id ORDER BY a.id DESC LIMIT 12`
    );
    const num = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v) || 0]));
    res.json({ today, orders: num(orders), bookings: num(bookings), customers: num(customers), upcoming, recent });
});

// ---------- Comenzi ----------

const ORDER_LIST_SQL = `SELECT o.*, c.full_name, c.phone, c.email,
    (SELECT GROUP_CONCAT(CONCAT(i.title, ' × ', i.qty) SEPARATOR ', ') FROM order_items i WHERE i.order_id = o.id) AS items_text
    FROM orders o JOIN customers c ON c.id = o.customer_id`;

router.get('/orders', async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.status) {
        where.push('o.status = ?');
        params.push(req.query.status);
    }
    if (req.query.q) {
        where.push('(o.code LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ?)');
        const q = `%${String(req.query.q).slice(0, 60)}%`;
        params.push(q, q, q);
    }
    const [rows] = await pool.query(`${ORDER_LIST_SQL} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.id DESC LIMIT 300`, params);
    res.json({ orders: rows });
});

router.get('/orders/:code', async (req, res) => {
    const [rows] = await pool.query(`${ORDER_LIST_SQL} WHERE o.code = ?`, [req.params.code]);
    if (!rows[0]) return res.status(404).json({ error: 'Comanda nu există.' });
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [rows[0].id]);
    const [bookings] = await pool.query('SELECT code, service, day, slot, status FROM bookings WHERE order_id = ?', [rows[0].id]);
    res.json({ order: rows[0], items, bookings });
});

router.patch('/orders/:code', async (req, res) => {
    const data = parseBody(orderUpdateSchema, req, res);
    if (!data) return;
    const out = await withTransaction(async (conn) => {
        const [rows] = await conn.query('SELECT id, customer_id, status FROM orders WHERE code = ? FOR UPDATE', [req.params.code]);
        const o = rows[0];
        if (!o) return null;
        if (data.status && data.status !== o.status) {
            await conn.query('UPDATE orders SET status = ? WHERE id = ?', [data.status, o.id]);
            await addActivity(conn, o.customer_id, 'status', `Comanda ${req.params.code}: ${ORDER_STATUS_RO[o.status]} → ${ORDER_STATUS_RO[data.status]}`, {
                refCode: req.params.code,
                by: by(req)
            });
            if (['delivered', 'completed'].includes(data.status)) await promoteToClient(conn, o.customer_id);
        }
        if (data.internalNotes !== undefined) await conn.query('UPDATE orders SET internal_notes = ? WHERE id = ?', [data.internalNotes, o.id]);
        return true;
    });
    if (!out) return res.status(404).json({ error: 'Comanda nu există.' });
    res.json({ ok: true });
});

// ---------- Lucrări (programări) ----------

const BOOKING_SQL = `SELECT b.*, c.full_name, c.phone, c.email, t.full_name AS technician, o.code AS order_code
    FROM bookings b JOIN customers c ON c.id = b.customer_id
    LEFT JOIN technicians t ON t.id = b.technician_id
    LEFT JOIN orders o ON o.id = b.order_id`;

router.get('/bookings', async (req, res) => {
    const from = isValidDate(req.query.from) ? req.query.from : addDays(businessToday(), -7);
    const to = isValidDate(req.query.to) ? req.query.to : addDays(businessToday(), 30);
    const params = [from, to];
    let extra = '';
    if (req.query.status) {
        extra = ' AND b.status = ?';
        params.push(req.query.status);
    }
    const [rows] = await pool.query(`${BOOKING_SQL} WHERE b.day BETWEEN ? AND ?${extra} ORDER BY b.day, b.slot, b.id`, params);
    res.json({ bookings: rows, from, to });
});

/** Calendarul săptămânii: lucrările + locurile libere + blocările, zi cu zi. */
router.get('/schedule', async (req, res) => {
    const from = isValidDate(req.query.from) ? req.query.from : businessToday();
    const to = isValidDate(req.query.to) && req.query.to >= from ? req.query.to : addDays(from, 6);
    const [rows] = await pool.query(`${BOOKING_SQL} WHERE b.day BETWEEN ? AND ? AND b.status <> 'cancelled' ORDER BY b.day, b.slot`, [from, to]);
    const blocked = await blockedSlots(from, to);
    const sched = await scheduleSettings();
    const days = daysBetween(from, to).map((day) => ({
        day,
        slots: slotsForDay(day, sched),
        blocked: blocked[day] || {},
        bookings: rows.filter((r) => r.day === day)
    }));
    res.json({ days, teams: sched.teams });
});

router.get('/bookings/:code', async (req, res) => {
    const [rows] = await pool.query(`${BOOKING_SQL} WHERE b.code = ?`, [req.params.code]);
    if (!rows[0]) return res.status(404).json({ error: 'Lucrarea nu există.' });
    res.json({ booking: rows[0] });
});

router.patch('/bookings/:code', async (req, res) => {
    const data = parseBody(bookingUpdateSchema, req, res);
    if (!data) return;
    const result = await withTransaction(async (conn) => {
        const [rows] = await conn.query('SELECT * FROM bookings WHERE code = ? FOR UPDATE', [req.params.code]);
        const b = rows[0];
        if (!b) return { status: 404, error: 'Lucrarea nu există.' };
        const sets = [];
        const params = [];
        const log = [];
        const day = data.day ?? b.day;
        const slot = data.slot ?? b.slot;
        if (day !== b.day || slot !== b.slot) {
            // Administratorul poate muta și în trecut / în afara ferestrei publice, dar nu peste capacitate sau pe ore blocate
            const problem = await slotProblem(conn, day, slot, { ignoreBookingId: b.id, staff: true });
            if (problem) return { status: 409, error: 'Ora aleasă e ocupată sau blocată.' };
            sets.push('day = ?', 'slot = ?');
            params.push(day, slot);
            log.push(`mutată pe ${day} ${slot}`);
        }
        if (data.status && data.status !== b.status) {
            sets.push('status = ?');
            params.push(data.status);
            log.push(`${BOOKING_STATUS_RO[b.status]} → ${BOOKING_STATUS_RO[data.status]}`);
            if (data.status === 'done') await promoteToClient(conn, b.customer_id);
        }
        if (data.technicianId !== undefined && data.technicianId !== b.technician_id) {
            sets.push('technician_id = ?');
            params.push(data.technicianId);
            if (data.technicianId) {
                const [t] = await conn.query('SELECT full_name FROM technicians WHERE id = ?', [data.technicianId]);
                if (!t[0]) return { status: 400, error: 'Tehnicianul nu există.' };
                log.push(`tehnician: ${t[0].full_name}`);
            } else log.push('fără tehnician');
        }
        if (data.finalMdl !== undefined) {
            sets.push('final_mdl = ?');
            params.push(data.finalMdl);
        }
        if (data.internalNotes !== undefined) {
            sets.push('internal_notes = ?');
            params.push(data.internalNotes);
        }
        if (sets.length) await conn.query(`UPDATE bookings SET ${sets.join(', ')} WHERE id = ?`, [...params, b.id]);
        if (log.length) await addActivity(conn, b.customer_id, 'status', `Lucrarea ${b.code}: ${log.join('; ')}`, { refCode: b.code, by: by(req) });
        return { ok: true };
    });
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json({ ok: true });
});

/** Lucrare adăugată de manager (ex. client care a sunat). */
router.post('/bookings', async (req, res) => {
    const schema = z.object({
        customerId: z.number().int().positive(),
        service: z.string().min(2).max(30),
        units: z.number().int().min(1).max(20).default(1),
        day: z.string().refine(isValidDate),
        slot: z.string().regex(/^\d{2}:\d{2}$/),
        address: z.string().trim().min(3).max(500),
        estimateMdl: z.number().int().min(0).nullable().optional(),
        internalNotes: z.string().max(5000).optional()
    });
    const data = parseBody(schema, req, res);
    if (!data) return;
    const result = await withTransaction(async (conn) => {
        const problem = await slotProblem(conn, data.day, data.slot, { staff: true });
        if (problem) return { error: 'Ora aleasă e ocupată sau blocată.' };
        const names = await serviceNames();
        const code = newCode('LU');
        await conn.query(
            `INSERT INTO bookings (code, customer_id, service, units, day, slot, address, status, estimate_mdl, internal_notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)`,
            [code, data.customerId, data.service, data.units, data.day, data.slot, data.address, data.estimateMdl ?? null, data.internalNotes || null]
        );
        await addActivity(conn, data.customerId, 'booking', `Lucrare adăugată: ${names.ro[data.service] || data.service}, ${data.day} ora ${data.slot}`, { refCode: code, by: by(req) });
        return { code };
    });
    if (result.error) return res.status(409).json({ error: result.error });
    res.status(201).json(result);
});

// ---------- Program: ore blocate ----------

router.get('/availability', async (req, res) => {
    const from = isValidDate(req.query.from) ? req.query.from : businessToday();
    const to = isValidDate(req.query.to) ? req.query.to : addDays(from, 13);
    res.json({ days: await availability(from, to) });
});

router.post('/blocks', async (req, res) => {
    const data = parseBody(blockSchema, req, res);
    if (!data) return;
    await pool.query('INSERT INTO blocked_slots (day, slot, reason) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE reason = VALUES(reason)', [
        data.day,
        data.slot,
        data.reason || null
    ]);
    res.status(201).json({ ok: true });
});

router.delete('/blocks', async (req, res) => {
    const data = parseBody(blockSchema.pick({ day: true, slot: true }), req, res);
    if (!data) return;
    await pool.query('DELETE FROM blocked_slots WHERE day = ? AND slot = ?', [data.day, data.slot]);
    res.json({ ok: true });
});

// ---------- Clienți (CRM) ----------

router.get('/customers', async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.q) {
        const q = `%${String(req.query.q).slice(0, 60)}%`;
        where.push('(c.full_name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR c.address LIKE ?)');
        params.push(q, q, q, q);
    }
    if (req.query.stage) {
        where.push('c.stage = ?');
        params.push(req.query.stage);
    }
    const [rows] = await pool.query(
        `SELECT c.*,
            (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id AND o.status <> 'cancelled') AS orders_count,
            (SELECT COALESCE(SUM(o.total_mdl), 0) FROM orders o WHERE o.customer_id = c.id AND o.status IN ('delivered','completed')) AS spent_mdl,
            (SELECT COUNT(*) FROM bookings b WHERE b.customer_id = c.id AND b.status <> 'cancelled') AS bookings_count,
            (SELECT MAX(a.created_at) FROM activities a WHERE a.customer_id = c.id) AS last_activity
         FROM customers c ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY last_activity DESC, c.id DESC LIMIT 300`,
        params
    );
    res.json({ customers: rows });
});

router.post('/customers', async (req, res) => {
    const data = parseBody(adminCustomerSchema, req, res);
    if (!data) return;
    const id = await withTransaction(async (conn) => {
        const id = await upsertCustomer(conn, { ...data });
        await addActivity(conn, id, 'note', 'Client adăugat manual', { by: by(req) });
        return id;
    });
    res.status(201).json({ id });
});

router.get('/customers/:id', async (req, res) => {
    const id = Number(req.params.id);
    const [rows] = await pool.query('SELECT * FROM customers WHERE id = ?', [id]);
    if (!rows[0]) return res.status(404).json({ error: 'Clientul nu există.' });
    const [orders] = await pool.query(`${ORDER_LIST_SQL} WHERE o.customer_id = ? ORDER BY o.id DESC`, [id]);
    const [bookings] = await pool.query(`${BOOKING_SQL} WHERE b.customer_id = ? ORDER BY b.day DESC, b.slot DESC`, [id]);
    const [activities] = await pool.query('SELECT * FROM activities WHERE customer_id = ? ORDER BY id DESC LIMIT 200', [id]);
    res.json({ customer: rows[0], orders, bookings, activities });
});

router.patch('/customers/:id', async (req, res) => {
    const data = parseBody(customerUpdateSchema, req, res);
    if (!data) return;
    const map = { fullName: 'full_name', email: 'email', address: 'address', stage: 'stage', notes: 'notes' };
    const sets = [];
    const params = [];
    for (const [k, col] of Object.entries(map)) {
        if (data[k] !== undefined) {
            sets.push(`${col} = ?`);
            params.push(data[k]);
        }
    }
    if (!sets.length) return res.json({ ok: true });
    const [r] = await pool.query(`UPDATE customers SET ${sets.join(', ')} WHERE id = ?`, [...params, Number(req.params.id)]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Clientul nu există.' });
    res.json({ ok: true });
});

router.post('/customers/:id/activities', async (req, res) => {
    const data = parseBody(activitySchema, req, res);
    if (!data) return;
    const id = Number(req.params.id);
    const [rows] = await pool.query('SELECT id FROM customers WHERE id = ?', [id]);
    if (!rows[0]) return res.status(404).json({ error: 'Clientul nu există.' });
    await addActivity(pool, id, data.kind, data.body, { by: by(req) });
    res.status(201).json({ ok: true });
});

// ---------- Produse ----------

router.get('/products', async (_req, res) => {
    const [rows] = await pool.query('SELECT * FROM products ORDER BY active DESC, brand, btu, price_mdl');
    res.json({ products: rows.map((r) => toProductDto(r, { admin: true })) });
});

function productParams(d) {
    return [
        d.brand, d.series, d.model, d.btu, d.areaM2, d.energyClass, d.inverter ? 1 : 0, d.wifi ? 1 : 0, d.priceMdl,
        d.oldPriceMdl ?? null, d.stock, d.imageUrl, d.descriptionRo, d.descriptionRu, d.featured ? 1 : 0, d.active ? 1 : 0
    ];
}
const PRODUCT_COLS = 'brand = ?, series = ?, model = ?, btu = ?, area_m2 = ?, energy_class = ?, inverter = ?, wifi = ?, price_mdl = ?, old_price_mdl = ?, stock = ?, image_url = ?, description_ro = ?, description_ru = ?, featured = ?, active = ?';

router.post('/products', async (req, res) => {
    const d = parseBody(productSchema, req, res);
    if (!d) return;
    let slug = slugify([d.brand, d.series, d.model].filter(Boolean).join(' '));
    const [dupe] = await pool.query('SELECT id FROM products WHERE slug = ?', [slug]);
    if (dupe.length) slug = `${slug}-${Date.now().toString(36)}`;
    const [r] = await pool.query(`INSERT INTO products SET slug = ?, ${PRODUCT_COLS}`, [slug, ...productParams(d)]);
    res.status(201).json({ id: r.insertId, slug });
});

router.patch('/products/:id', async (req, res) => {
    const d = parseBody(productSchema, req, res);
    if (!d) return;
    const [r] = await pool.query(`UPDATE products SET ${PRODUCT_COLS} WHERE id = ?`, [...productParams(d), Number(req.params.id)]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Produsul nu există.' });
    res.json({ ok: true });
});

// ---------- Tehnicieni ----------

router.get('/technicians', async (_req, res) => {
    const [rows] = await pool.query('SELECT * FROM technicians ORDER BY active DESC, full_name');
    res.json({ technicians: rows });
});

router.post('/technicians', async (req, res) => {
    const d = parseBody(technicianSchema, req, res);
    if (!d) return;
    const [r] = await pool.query('INSERT INTO technicians (full_name, phone, active) VALUES (?, ?, ?)', [d.fullName, d.phone || null, d.active ? 1 : 0]);
    res.status(201).json({ id: r.insertId });
});

router.patch('/technicians/:id', async (req, res) => {
    const d = parseBody(technicianSchema, req, res);
    if (!d) return;
    await pool.query('UPDATE technicians SET full_name = ?, phone = ?, active = ? WHERE id = ?', [d.fullName, d.phone || null, d.active ? 1 : 0, Number(req.params.id)]);
    res.json({ ok: true });
});

// ---------- Utilizatori (doar administratorul) ----------

router.get('/users', requireAdmin, async (_req, res) => {
    const [rows] = await pool.query('SELECT id, email, full_name, role, last_login_at, created_at FROM users ORDER BY id');
    res.json({ users: rows });
});

router.post('/users', requireAdmin, async (req, res) => {
    const d = parseBody(
        z.object({
            email: z.string().trim().toLowerCase().pipe(z.email()),
            fullName: z.string().trim().min(2).max(120),
            password: z.string().min(10).max(200),
            role: z.enum(['admin', 'manager']).default('manager')
        }),
        req,
        res
    );
    if (!d) return;
    const hash = await bcrypt.hash(d.password, 12);
    try {
        await pool.query('INSERT INTO users (email, password_hash, full_name, role) VALUES (?, ?, ?, ?)', [d.email, hash, d.fullName, d.role]);
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Există deja un cont cu acest email.' });
        throw err;
    }
    res.status(201).json({ ok: true });
});

router.delete('/users/:id', requireAdmin, async (req, res) => {
    if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'Nu îți poți șterge propriul cont.' });
    await pool.query('DELETE FROM users WHERE id = ?', [Number(req.params.id)]);
    res.json({ ok: true });
});

// ---------- Ștergeri ----------
// Comenzile și lucrările le șterge doar administratorul; anularea (status) rămâne varianta obișnuită.

router.delete('/orders/:code', requireAdmin, async (req, res) => {
    const ok = await withTransaction(async (conn) => {
        const [rows] = await conn.query('SELECT id, customer_id FROM orders WHERE code = ? FOR UPDATE', [req.params.code]);
        if (!rows[0]) return false;
        await conn.query('UPDATE bookings SET order_id = NULL WHERE order_id = ?', [rows[0].id]);
        await conn.query('DELETE FROM orders WHERE id = ?', [rows[0].id]);
        await addActivity(conn, rows[0].customer_id, 'status', `Comanda ${req.params.code} a fost ștearsă`, { by: by(req) });
        return true;
    });
    if (!ok) return res.status(404).json({ error: 'Comanda nu există.' });
    res.json({ ok: true });
});

router.delete('/bookings/:code', requireAdmin, async (req, res) => {
    const ok = await withTransaction(async (conn) => {
        const [rows] = await conn.query('SELECT id, customer_id FROM bookings WHERE code = ? FOR UPDATE', [req.params.code]);
        if (!rows[0]) return false;
        await conn.query('DELETE FROM bookings WHERE id = ?', [rows[0].id]);
        await addActivity(conn, rows[0].customer_id, 'status', `Lucrarea ${req.params.code} a fost ștearsă`, { by: by(req) });
        return true;
    });
    if (!ok) return res.status(404).json({ error: 'Lucrarea nu există.' });
    res.json({ ok: true });
});

/** Clientul se șterge cu tot cu comenzile, lucrările și istoricul lui (ex. la cererea lui). */
router.delete('/customers/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const ok = await withTransaction(async (conn) => {
        const [rows] = await conn.query('SELECT id FROM customers WHERE id = ? FOR UPDATE', [id]);
        if (!rows[0]) return false;
        await conn.query('DELETE FROM bookings WHERE customer_id = ?', [id]);
        await conn.query('DELETE FROM orders WHERE customer_id = ?', [id]);
        await conn.query('DELETE FROM customers WHERE id = ?', [id]);
        return true;
    });
    if (!ok) return res.status(404).json({ error: 'Clientul nu există.' });
    res.json({ ok: true });
});

router.delete('/products/:id', async (req, res) => {
    const id = Number(req.params.id);
    // Comenzile vechi păstrează numele și prețul produsului (sunt copiate în order_items)
    await pool.query('UPDATE order_items SET product_id = NULL WHERE product_id = ?', [id]);
    const [r] = await pool.query('DELETE FROM products WHERE id = ?', [id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Produsul nu există.' });
    res.json({ ok: true });
});

router.delete('/technicians/:id', async (req, res) => {
    const id = Number(req.params.id);
    await pool.query('UPDATE bookings SET technician_id = NULL WHERE technician_id = ?', [id]);
    await pool.query('DELETE FROM technicians WHERE id = ?', [id]);
    res.json({ ok: true });
});

// ---------- Setări: firmă, program, prețuri, texte ----------

router.get('/settings', async (_req, res) => {
    res.json({ settings: await getSettings(), defaults: DEFAULTS, envTeams: config.bookingTeams });
});

router.put('/settings/:name', async (req, res) => {
    const result = await saveSetting(req.params.name, req.body ?? {});
    if (!result.ok) return res.status(400).json({ error: 'Verifică datele introduse.', code: 'VALIDATION', fields: result.fields });
    res.json({ ok: true, value: result.value });
});

// ---------- Servicii ----------

const serviceSchema = z.object({
    nameRo: z.string().trim().min(2).max(120),
    nameRu: z.string().trim().min(2).max(120),
    descRo: z.string().trim().max(2000).default(''),
    descRu: z.string().trim().max(2000).default(''),
    fromMdl: z.number().int().min(0).max(1_000_000),
    perUnit: z.boolean(),
    active: z.boolean(),
    sort: z.number().int().min(-1000).max(10000).default(0)
});

router.get('/services', async (_req, res) => {
    res.json({ services: await listServices({ all: true }) });
});

router.post('/services', async (req, res) => {
    const d = parseBody(serviceSchema, req, res);
    if (!d) return;
    let code = slugify(d.nameRo).slice(0, 24) || 'serviciu';
    const [dupe] = await pool.query('SELECT id FROM services WHERE code = ?', [code]);
    if (dupe.length) code = `${code.slice(0, 20)}-${Date.now().toString(36).slice(-3)}`;
    const [r] = await pool.query(
        'INSERT INTO services (code, name_ro, name_ru, desc_ro, desc_ru, from_mdl, per_unit, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [code, d.nameRo, d.nameRu, d.descRo, d.descRu, d.fromMdl, d.perUnit ? 1 : 0, d.active ? 1 : 0, d.sort]
    );
    res.status(201).json({ id: r.insertId, code });
});

router.patch('/services/:id', async (req, res) => {
    const d = parseBody(serviceSchema, req, res);
    if (!d) return;
    const [r] = await pool.query(
        'UPDATE services SET name_ro = ?, name_ru = ?, desc_ro = ?, desc_ru = ?, from_mdl = ?, per_unit = ?, active = ?, sort = ? WHERE id = ?',
        [d.nameRo, d.nameRu, d.descRo, d.descRu, d.fromMdl, d.perUnit ? 1 : 0, d.active ? 1 : 0, d.sort, Number(req.params.id)]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Serviciul nu există.' });
    res.json({ ok: true });
});

router.delete('/services/:id', async (req, res) => {
    const [rows] = await pool.query('SELECT code FROM services WHERE id = ?', [Number(req.params.id)]);
    if (!rows[0]) return res.status(404).json({ error: 'Serviciul nu există.' });
    if (rows[0].code === 'installation') return res.status(409).json({ error: 'Montajul e folosit de comenzile cu montaj. Îl poți ascunde, dar nu șterge.' });
    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM bookings WHERE service = ?', [rows[0].code]);
    if (n > 0) return res.status(409).json({ error: `Serviciul are ${n} lucrări în istoric. Ascunde-l în loc să-l ștergi.` });
    await pool.query('DELETE FROM services WHERE id = ?', [Number(req.params.id)]);
    res.json({ ok: true });
});

// ---------- Poze (încărcate din panou, păstrate în baza de date) ----------

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

router.post('/images', async (req, res) => {
    const type = String(req.headers['content-type'] || '').split(';')[0].trim();
    if (!IMAGE_TYPES.has(type)) return res.status(415).json({ error: 'Doar poze JPG, PNG sau WebP.' });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ error: 'Poza lipsește.' });
    const [r] = await pool.query('INSERT INTO images (mime, bytes, size) VALUES (?, ?, ?)', [type, req.body, req.body.length]);
    res.status(201).json({ id: r.insertId, url: `/api/images/${r.insertId}` });
});

export default router;
