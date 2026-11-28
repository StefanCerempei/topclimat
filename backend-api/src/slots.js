// Ferestrele de sosire pentru lucrări (ora de start, ora Chișinăului).
// Pe aceeași oră se pot face atâtea programări câte echipe sunt (BOOKING_TEAMS).
// O fereastră e ocupată de programările active (nu de cele anulate) și de blocările administratorului.
import { pool } from './db.js';
import { config } from './config.js';
import { addDays, businessToday, daysBetween, weekday } from './time.js';

// Program: L–V 8:00–19:00, S 9:00–15:00, D închis
const WEEKDAY_SLOTS = ['08:00', '10:00', '12:00', '14:00', '16:00'];
const SATURDAY_SLOTS = ['09:00', '11:00', '13:00'];

// Programările se fac de mâine încolo, cel mult 45 de zile înainte.
export const MIN_DAYS_AHEAD = 1;
export const MAX_DAYS_AHEAD = 45;

export function slotsForDay(day) {
    const wd = weekday(day);
    if (wd === 0) return [];
    return wd === 6 ? SATURDAY_SLOTS : WEEKDAY_SLOTS;
}

export function bookingWindow() {
    const today = businessToday();
    return { from: addDays(today, MIN_DAYS_AHEAD), to: addDays(today, MAX_DAYS_AHEAD) };
}

/** Ore / zile blocate, ca { 'YYYY-MM-DD': { '10:00': 'motiv', '*': 'motiv' } }. */
export async function blockedSlots(from, to, conn = pool) {
    const [rows] = await conn.query('SELECT day, slot, reason FROM blocked_slots WHERE day BETWEEN ? AND ?', [from, to]);
    const out = {};
    for (const r of rows) (out[r.day] ||= {})[r.slot] = r.reason || '';
    return out;
}

async function bookedCounts(from, to, conn = pool) {
    const [rows] = await conn.query(
        `SELECT day, slot, COUNT(*) AS n FROM bookings
         WHERE day BETWEEN ? AND ? AND status <> 'cancelled'
         GROUP BY day, slot`,
        [from, to]
    );
    const out = {};
    for (const r of rows) (out[r.day] ||= {})[r.slot] = Number(r.n);
    return out;
}

/**
 * Disponibilitatea pe zile: [{ day, slots: [{ time, free }] }].
 * Zilele din afara ferestrei de programare sau fără program au `slots: []`.
 */
export async function availability(from, to) {
    const win = bookingWindow();
    const start = from < win.from ? win.from : from;
    const end = to > win.to ? win.to : to;
    if (start > end) return [];
    const [blocked, counts] = await Promise.all([blockedSlots(start, end), bookedCounts(start, end)]);
    return daysBetween(start, end).map((day) => {
        const dayBlocked = blocked[day] || {};
        const allDay = '*' in dayBlocked;
        return {
            day,
            slots: slotsForDay(day).map((time) => {
                const used = counts[day]?.[time] || 0;
                const free = allDay || time in dayBlocked ? 0 : Math.max(0, config.bookingTeams - used);
                return { time, free };
            })
        };
    });
}

/**
 * Verifică într-o tranzacție că ora e încă liberă (blochează rândurile zilei cu FOR UPDATE,
 * ca două programări simultane să nu ia ultimul loc). Întoarce null dacă e liberă, altfel motivul.
 */
export async function slotProblem(conn, day, slot, { ignoreBookingId = null, staff = false } = {}) {
    // Managerul poate programa și în afara ferestrei publice / a orelor standard (ex. o urgență),
    // dar nu pe ore blocate și nu peste numărul de echipe.
    if (!staff) {
        const win = bookingWindow();
        if (day < win.from || day > win.to) return 'outside_window';
        if (!slotsForDay(day).includes(slot)) return 'no_such_slot';
    }
    const blocked = await blockedSlots(day, day, conn);
    if (blocked[day] && ('*' in blocked[day] || slot in blocked[day])) return 'blocked';
    const [rows] = await conn.query(
        `SELECT id FROM bookings WHERE day = ? AND slot = ? AND status <> 'cancelled' ${ignoreBookingId ? 'AND id <> ?' : ''} FOR UPDATE`,
        ignoreBookingId ? [day, slot, ignoreBookingId] : [day, slot]
    );
    if (rows.length >= config.bookingTeams) return 'taken';
    return null;
}
