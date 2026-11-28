import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { pool } from '../db.js';
import { setSessionCookie, clearSessionCookie, publicUser, requireStaff } from '../auth.js';
import { loginSchema, parseBody } from '../validation.js';
import { z } from 'zod';

const router = Router();

// Limităm încercările ca să nu se poată ghici parole prin forță brută.
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Prea multe încercări. Încearcă din nou peste câteva minute.' }
});

// Hash fals folosit când emailul nu există, ca timpul de răspuns să nu dezvăluie conturile existente.
const DUMMY_HASH = bcrypt.hashSync('topclimat-timing-protection', 12);

router.post('/login', authLimiter, async (req, res) => {
    const data = parseBody(loginSchema, req, res);
    if (!data) return;
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [data.email]);
    const row = rows[0];
    const ok = await bcrypt.compare(data.password, row?.password_hash || DUMMY_HASH);
    if (!row || !ok) return res.status(401).json({ error: 'Email sau parolă greșită.' });
    await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [row.id]);
    const user = publicUser(row);
    setSessionCookie(res, user, row.session_version);
    res.json({ user });
});

router.post('/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
});

router.get('/me', (req, res) => {
    res.json({ user: req.user || null });
});

router.post('/password', requireStaff, authLimiter, async (req, res) => {
    const data = parseBody(z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(10).max(200) }), req, res);
    if (!data) return;
    const [rows] = await pool.query('SELECT password_hash, session_version FROM users WHERE id = ?', [req.user.id]);
    if (!(await bcrypt.compare(data.currentPassword, rows[0].password_hash))) {
        return res.status(400).json({ error: 'Parola actuală e greșită.' });
    }
    const hash = await bcrypt.hash(data.newPassword, 12);
    const sv = rows[0].session_version + 1;
    await pool.query('UPDATE users SET password_hash = ?, session_version = ? WHERE id = ?', [hash, sv, req.user.id]);
    setSessionCookie(res, req.user, sv); // celelalte dispozitive sunt deconectate
    res.json({ ok: true });
});

export default router;
