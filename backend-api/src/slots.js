// Ferestrele de sosire pentru lucrări (ora de start, ora Chișinăului), după programul din Setări.
// Pe aceeași oră se pot face atâtea programări câte echipe sunt.
// O fereastră e ocupată de programările active (nu de cele anulate) și de blocările administratorului.
import { pool } from './db.js';
import { config } from './config.js';
import { getSetting } from './settings.js';
import { addDays, businessToday, daysBetween, weekday } from './time.js';

export async function scheduleSettings() {
    const s = await getSetting('schedule');
    return { ...s, teams: s.teams || config.bookingTeams };
}

export function slotsForDay(day, schedule) {
    return schedule.days[weekday(day)] || [];
}

export async function bookingWindow(schedule) {
    const s = schedule || (await scheduleSettings());
    const today = businessToday();
    return { from: addDays(today, s.minDaysAhead), to: addDays(today, s.maxDaysAhead) };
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
    const s = await scheduleSettings();
    const win = await bookingWindow(s);
    const start = from < win.from ? win.from : from;
    const end = to > win.to ? win.to : to;
    if (start > end) return [];
    const [blocked, counts] = await Promise.all([blockedSlots(start, end), bookedCounts(start, end)]);
    return daysBetween(start, end).map((day) => {
        const dayBlocked = blocked[day] || {};
        const allDay = '*' in dayBlocked;
        return {
            day,
            slots: slotsForDay(day, s).map((time) => {
                const used = counts[day]?.[time] || 0;
                const free = allDay || time in dayBlocked ? 0 : Math.max(0, s.teams - used);
                return { time, free };
            })
        };
    });
}

/**
 * Verifică într-o tranzacție că ora e încă liberă (blochează rândurile cu FOR UPDATE,
 * ca două programări simultane să nu ia ultimul loc). Întoarce null dacă e liberă, altfel motivul.
 */
export async function slotProblem(conn, day, slot, { ignoreBookingId = null, staff = false } = {}) {
    const s = await scheduleSettings();
    // Managerul poate programa și în afara ferestrei publice / a orelor standard (ex. o urgență),
    // dar nu pe ore blocate și nu peste numărul de echipe.
    if (!staff) {
        const win = await bookingWindow(s);
        if (day < win.from || day > win.to) return 'outside_window';
        if (!slotsForDay(day, s).includes(slot)) return 'no_such_slot';
    }
    const blocked = await blockedSlots(day, day, conn);
    if (blocked[day] && ('*' in blocked[day] || slot in blocked[day])) return 'blocked';
    const [rows] = await conn.query(
        `SELECT id FROM bookings WHERE day = ? AND slot = ? AND status <> 'cancelled' ${ignoreBookingId ? 'AND id <> ?' : ''} FOR UPDATE`,
        ignoreBookingId ? [day, slot, ignoreBookingId] : [day, slot]
    );
    if (rows.length >= s.teams) return 'taken';
    return null;
}
