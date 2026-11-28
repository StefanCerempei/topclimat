// Setările editabile din panou, păstrate în tabela `settings` ca JSON.
// Valorile lipsă se completează din DEFAULTS, deci o bază nouă merge fără nicio configurare.
// Cache în memorie (aplicația rulează într-un singur proces pe Hostinger), golit la fiecare salvare.
import { z } from 'zod';
import { pool } from './db.js';
import { normalizeMdPhone } from './text.js';

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const slotsList = z.array(HHMM).max(12).transform((a) => [...new Set(a)].sort());

export const DEFAULTS = {
    company: {
        name: 'Top Climat MD',
        phone: '+37361141157',
        email: 'contact@topclimat.md',
        addressRo: 'Chișinău, Republica Moldova',
        addressRu: 'Кишинёв, Республика Молдова',
        hoursRo: 'L–V 8:00–19:00 · S 9:00–15:00',
        hoursRu: 'Пн–Пт 8:00–19:00 · Сб 9:00–15:00',
        facebook: 'https://www.facebook.com/topclimat.md',
        instagram: 'https://www.instagram.com/topclimat.md',
        // Unde vin alertele de comandă / programare nouă (gol = ORDER_NOTIFY_EMAIL sau SMTP_USER)
        notifyEmail: ''
    },
    schedule: {
        // Ora de start a fiecărei ferestre, pe zile: 0 = duminică … 6 = sâmbătă
        days: {
            0: [],
            1: ['08:00', '10:00', '12:00', '14:00', '16:00'],
            2: ['08:00', '10:00', '12:00', '14:00', '16:00'],
            3: ['08:00', '10:00', '12:00', '14:00', '16:00'],
            4: ['08:00', '10:00', '12:00', '14:00', '16:00'],
            5: ['08:00', '10:00', '12:00', '14:00', '16:00'],
            6: ['09:00', '11:00', '13:00']
        },
        slotHours: 2,
        teams: null, // null = BOOKING_TEAMS din variabilele de mediu
        minDaysAhead: 1,
        maxDaysAhead: 45
    },
    pricing: {
        // Montajul adăugat la comanda unui aparat
        installSmall: 1800,
        installLarge: 2500,
        largeFromBtu: 18000,
        freeDelivery: true
    },
    // Texte suprascrise pe site: { ro: { 'home.title': '…' }, ru: { … } }. Gol = textul implicit.
    content: { ro: {}, ru: {} }
};

export const SCHEMAS = {
    company: z.object({
        name: z.string().trim().min(2).max(80),
        phone: z
            .string()
            .trim()
            .refine((v) => normalizeMdPhone(v) !== null, 'invalid_phone')
            .transform((v) => normalizeMdPhone(v)),
        email: z.string().trim().toLowerCase().pipe(z.email()),
        addressRo: z.string().trim().max(200),
        addressRu: z.string().trim().max(200),
        hoursRo: z.string().trim().max(120),
        hoursRu: z.string().trim().max(120),
        facebook: z.string().trim().max(300).refine((v) => !v || /^https:\/\//.test(v), 'invalid_url'),
        instagram: z.string().trim().max(300).refine((v) => !v || /^https:\/\//.test(v), 'invalid_url'),
        notifyEmail: z.string().trim().max(500)
    }),
    schedule: z.object({
        days: z.object({ 0: slotsList, 1: slotsList, 2: slotsList, 3: slotsList, 4: slotsList, 5: slotsList, 6: slotsList }),
        slotHours: z.number().min(0.5).max(12),
        teams: z.number().int().min(1).max(50).nullable(),
        minDaysAhead: z.number().int().min(0).max(30),
        maxDaysAhead: z.number().int().min(1).max(365)
    }),
    pricing: z.object({
        installSmall: z.number().int().min(0).max(100000),
        installLarge: z.number().int().min(0).max(100000),
        largeFromBtu: z.number().int().min(5000).max(60000),
        freeDelivery: z.boolean()
    }),
    content: z.object({
        ro: z.record(z.string().max(80), z.string().max(3000)),
        ru: z.record(z.string().max(80), z.string().max(3000))
    })
};

let cache = null;

async function loadAll() {
    const [rows] = await pool.query('SELECT name, value FROM settings');
    const out = structuredClone(DEFAULTS);
    for (const r of rows) {
        if (!(r.name in DEFAULTS)) continue;
        try {
            const v = JSON.parse(r.value);
            out[r.name] = r.name === 'content' ? { ro: {}, ru: {}, ...v } : { ...DEFAULTS[r.name], ...v };
        } catch {
            console.error(`[topclimat] Setarea „${r.name}” nu e JSON valid; folosesc valorile implicite.`);
        }
    }
    return out;
}

export async function getSettings() {
    if (!cache) cache = await loadAll();
    return cache;
}

export async function getSetting(name) {
    return (await getSettings())[name];
}

/** Validează și salvează o setare. Întoarce { ok, value } sau { ok:false, fields }. */
export async function saveSetting(name, input) {
    const schema = SCHEMAS[name];
    if (!schema) return { ok: false, fields: { name: 'unknown' } };
    const merged = name === 'content' ? input : { ...(await getSetting(name)), ...input };
    const parsed = schema.safeParse(merged);
    if (!parsed.success) {
        const fields = {};
        for (const i of parsed.error.issues) fields[i.path.join('.')] ||= i.message;
        return { ok: false, fields };
    }
    let value = parsed.data;
    if (name === 'schedule' && value.maxDaysAhead < value.minDaysAhead) value = { ...value, maxDaysAhead: value.minDaysAhead };
    if (name === 'content') {
        // Păstrăm doar textele completate: un câmp golit revine la textul implicit
        for (const lang of ['ro', 'ru']) value[lang] = Object.fromEntries(Object.entries(value[lang]).filter(([, v]) => v.trim() !== ''));
    }
    await pool.query('INSERT INTO settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)', [name, JSON.stringify(value)]);
    cache = null;
    return { ok: true, value };
}

/** Numărul afișat: +37361141157 → +373 61 141 157 */
export function phoneLabel(phone) {
    const m = /^\+373(\d{2})(\d{3})(\d{3})$/.exec(phone || '');
    return m ? `+373 ${m[1]} ${m[2]} ${m[3]}` : phone;
}
