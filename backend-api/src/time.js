// Toate datele de programare sunt în ora Chișinăului, indiferent de fusul orar al serverului.
export const BUSINESS_TZ = 'Europe/Chisinau';

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Data de azi la Chișinău, „YYYY-MM-DD”. */
export const businessToday = () => dayFmt.format(new Date());

/** „YYYY-MM-DD” valid (inclusiv 29 februarie doar în anii bisecți)? */
export function isValidDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
    const d = new Date(`${value}T12:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function addDays(day, n) {
    const d = new Date(`${day}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}

/** 0 = duminică … 6 = sâmbătă */
export const weekday = (day) => new Date(`${day}T12:00:00Z`).getUTCDay();

export function daysBetween(from, to) {
    const out = [];
    for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
    return out;
}
