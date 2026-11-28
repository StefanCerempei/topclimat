import crypto from 'node:crypto';

/** „MDV Forest On/Off MDSAF-07HRN8” → „mdv-forest-on-off-mdsaf-07hrn8” */
export function slugify(value) {
    return String(value)
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 150);
}

/** Cod scurt, ușor de dictat la telefon: TC-7K3M9P (fără 0/O/1/I). */
export function newCode(prefix) {
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const bytes = crypto.randomBytes(6);
    let out = '';
    for (const b of bytes) out += alphabet[b % alphabet.length];
    return `${prefix}-${out}`;
}

/**
 * Numere din Moldova: 8 cifre naționale, opțional cu 0 în față sau prefixul +373 / 373.
 * Întoarce forma +373XXXXXXXX sau null dacă nu e valid.
 */
export function normalizeMdPhone(value) {
    let digits = String(value || '').replace(/\D/g, '');
    if (digits.startsWith('00373')) digits = digits.slice(5);
    else if (digits.startsWith('373') && digits.length === 11) digits = digits.slice(3);
    else if (digits.startsWith('0') && digits.length === 9) digits = digits.slice(1);
    if (!/^[2-9]\d{7}$/.test(digits)) return null;
    return `+373${digits}`;
}

/** +37361141157 → +373 61 141 157 */
export function formatMdPhone(phone) {
    const m = /^\+373(\d{2})(\d{3})(\d{3})$/.exec(phone || '');
    return m ? `+373 ${m[1]} ${m[2]} ${m[3]}` : phone;
}

export const escapeHtml = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
