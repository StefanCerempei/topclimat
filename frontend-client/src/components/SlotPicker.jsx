// Alegerea zilei și a orei pentru o lucrare, cu locurile libere de la server.
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useLang, fmtDay } from '../i18n';
import { useSite } from '../context/SiteContext';

const addDays = (day, n) => {
    const d = new Date(`${day}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
};

const SPAN = 14; // câte zile arătăm odată

export default function SlotPicker({ value, onChange }) {
    const { t, lang } = useLang();
    const { slotHours } = useSite();
    const [window_, setWindow] = useState(null);
    const [start, setStart] = useState(null);
    const [days, setDays] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        api.services()
            .then((d) => {
                setWindow(d.window);
                setStart(d.window.from);
            })
            .catch((e) => setError(e.message));
    }, []);

    useEffect(() => {
        if (!start) return;
        setDays(null);
        api.availability(start, addDays(start, SPAN - 1))
            .then((d) => setDays(d.days))
            .catch((e) => setError(e.message));
    }, [start]);

    if (error) return <p className="form-error">{t.common.error}</p>;
    if (!days) return <p className="muted">{t.common.loading}</p>;

    const selectedDay = days.find((d) => d.day === value.day);
    const canPrev = start > window_.from;
    const canNext = addDays(start, SPAN) <= window_.to;

    return (
        <div className="slot-picker">
            <div className="slot-head">
                <h3>{t.booking.pickDay}</h3>
                <div className="slot-nav">
                    <button type="button" className="icon-btn" disabled={!canPrev} onClick={() => setStart(addDays(start, -SPAN) < window_.from ? window_.from : addDays(start, -SPAN))} aria-label="←">
                        ‹
                    </button>
                    <button type="button" className="icon-btn" disabled={!canNext} onClick={() => setStart(addDays(start, SPAN))} aria-label="→">
                        ›
                    </button>
                </div>
            </div>
            <div className="day-grid" role="radiogroup" aria-label={t.booking.pickDay}>
                {days.map((d) => {
                    const free = d.slots.reduce((s, x) => s + x.free, 0);
                    const closed = d.slots.length === 0;
                    const selected = value.day === d.day;
                    return (
                        <button
                            key={d.day}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`day-cell ${selected ? 'is-selected' : ''}`}
                            disabled={free === 0}
                            onClick={() => onChange({ day: d.day, slot: null })}
                        >
                            <span className="day-wd">{fmtDay(d.day, lang, { weekday: 'short' })}</span>
                            <span className="day-num">{fmtDay(d.day, lang, { day: 'numeric' })}</span>
                            <span className="day-mo">{fmtDay(d.day, lang, { month: 'short' })}</span>
                            {free === 0 && <span className="day-state">{closed ? t.booking.closed : t.booking.full}</span>}
                        </button>
                    );
                })}
            </div>

            {selectedDay && (
                <>
                    <h3 className="slot-time-title">
                        {t.booking.pickTime} · <span className="muted">{fmtDay(selectedDay.day, lang)}</span>
                    </h3>
                    {selectedDay.slots.some((s) => s.free > 0) ? (
                        <div className="time-grid" role="radiogroup" aria-label={t.booking.pickTime}>
                            {selectedDay.slots.map((s) => {
                                const [h, m] = s.time.split(':').map(Number);
                                const endMin = h * 60 + m + Math.round(slotHours * 60);
                                const end = `${String(Math.floor(endMin / 60) % 24).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
                                return (
                                    <button
                                        key={s.time}
                                        type="button"
                                        role="radio"
                                        aria-checked={value.slot === s.time}
                                        className={`time-cell ${value.slot === s.time ? 'is-selected' : ''}`}
                                        disabled={s.free === 0}
                                        onClick={() => onChange({ day: selectedDay.day, slot: s.time })}
                                    >
                                        {s.time}–{end}
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="muted">{t.booking.noSlots}</p>
                    )}
                </>
            )}
        </div>
    );
}
