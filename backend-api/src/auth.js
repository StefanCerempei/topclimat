import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { pool } from './db.js';

export const SESSION_COOKIE = 'tc_session';

/** `sessionVersion` crește la schimbarea parolei: sesiunile vechi nu mai sunt acceptate. */
export function setSessionCookie(res, user, sessionVersion = 0) {
    const token = jwt.sign({ sub: String(user.id), role: user.role, sv: sessionVersion }, config.jwtSecret, {
        expiresIn: `${config.sessionDays}d`
    });
    res.cookie(SESSION_COOKIE, token, {
        httpOnly: true, // JavaScript-ul din pagină nu poate citi cookie-ul (protecție XSS)
        secure: config.isProduction, // doar prin HTTPS în producție
        sameSite: config.corsOrigin ? 'none' : 'lax',
        maxAge: config.sessionDays * 24 * 60 * 60 * 1000,
        path: '/'
    });
}

export function clearSessionCookie(res) {
    res.clearCookie(SESSION_COOKIE, {
        httpOnly: true,
        secure: config.isProduction,
        sameSite: config.corsOrigin ? 'none' : 'lax',
        path: '/'
    });
}

export function publicUser(row) {
    return { id: row.id, email: row.email, fullName: row.full_name, role: row.role };
}

/** Atașează req.user dacă există o sesiune validă. Nu blochează cererea. */
export async function loadUser(req, _res, next) {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) return next();
    try {
        const payload = jwt.verify(token, config.jwtSecret);
        // Citim din DB la fiecare cerere: un cont șters pierde accesul imediat.
        const [rows] = await pool.query('SELECT id, email, full_name, role, session_version FROM users WHERE id = ?', [
            Number(payload.sub)
        ]);
        const row = rows[0];
        if (row && (payload.sv ?? 0) === row.session_version) {
            req.user = publicUser(row);
        }
    } catch {
        // token invalid sau expirat: tratat ca neautentificat
    }
    next();
}

/** Panoul de administrare: administratori și manageri. */
export function requireStaff(req, res, next) {
    if (!req.user) return res.status(401).json({ error: 'Autentifică-te mai întâi.' });
    next();
}

export function requireAdmin(req, res, next) {
    if (!req.user) return res.status(401).json({ error: 'Autentifică-te mai întâi.' });
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Doar administratorul are acces.' });
    next();
}
