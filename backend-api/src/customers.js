// CRM: clientul e identificat după telefon. Fiecare comandă / programare / mesaj
// de pe site găsește sau creează clientul și adaugă o intrare în istoricul lui.
import { pool } from './db.js';

/**
 * Găsește clientul după telefon sau îl creează. Completează emailul / adresa dacă lipseau
 * (nu suprascrie ce a corectat deja managerul în CRM).
 */
export async function upsertCustomer(conn, { fullName, phone, email = null, address = null, lang = 'ro', source = 'site' }) {
    const [rows] = await conn.query('SELECT id, email, address FROM customers WHERE phone = ? FOR UPDATE', [phone]);
    if (rows[0]) {
        const c = rows[0];
        await conn.query('UPDATE customers SET email = COALESCE(email, ?), address = COALESCE(address, ?), lang = ? WHERE id = ?', [
            email,
            address,
            lang,
            c.id
        ]);
        return c.id;
    }
    const [result] = await conn.query(
        'INSERT INTO customers (full_name, phone, email, address, lang, source) VALUES (?, ?, ?, ?, ?, ?)',
        [fullName, phone, email, address, lang, source]
    );
    return result.insertId;
}

export async function addActivity(conn, customerId, kind, body, { refCode = null, by = null } = {}) {
    await conn.query('INSERT INTO activities (customer_id, kind, body, ref_code, created_by) VALUES (?, ?, ?, ?, ?)', [
        customerId,
        kind,
        body,
        refCode,
        by
    ]);
}

/** Un client cu o comandă sau lucrare finalizată devine „client” (dacă era „lead”). */
export async function promoteToClient(conn, customerId) {
    await conn.query("UPDATE customers SET stage = 'client' WHERE id = ? AND stage = 'lead'", [customerId]);
}

/** Rulează `fn(conn)` într-o tranzacție. */
export async function withTransaction(fn) {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const out = await fn(conn);
        await conn.commit();
        return out;
    } catch (err) {
        await conn.rollback().catch(() => {});
        throw err;
    } finally {
        conn.release();
    }
}
