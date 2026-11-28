// Calendarul lucrărilor pe săptămână + panoul de editare al lucrării selectate.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAdminServices, useAdminUser } from './AdminApp';
import { useLoad, Loading, lei, dayLabel, todayStr, addDays, BOOKING_STATUS, Status, PhoneLink } from './shared';

const mondayOf = (day) => {
    const d = new Date(`${day}T12:00:00Z`);
    const wd = (d.getUTCDay() + 6) % 7;
    return addDays(day, -wd);
};

export default function BookingsPage() {
    const [params, setParams] = useSearchParams();
    const [week, setWeek] = useState(() => mondayOf(todayStr()));
    const state = useLoad(() => api.admin.schedule(week, addDays(week, 6)), [week]);
    const techs = useLoad(() => api.admin.technicians(), []);
    const selected = params.get('cod');

    const select = (code) => setParams(code ? { cod: code } : {});

    return (
        <div className="a-page a-page-wide">
            <header className="a-head a-head-row">
                <div>
                    <h1>Lucrări</h1>
                    <p className="a-muted">
                        {dayLabel(week, { day: 'numeric', month: 'long' })} – {dayLabel(addDays(week, 6), { day: 'numeric', month: 'long' })}
                        {state.data ? ` · ${state.data.teams} echipe pe oră` : ''}
                    </p>
                </div>
                <div className="a-row">
                    <button className="a-btn" onClick={() => setWeek(addDays(week, -7))}>
                        ‹ Săpt. anterioară
                    </button>
                    <button className="a-btn" onClick={() => setWeek(mondayOf(todayStr()))}>
                        Azi
                    </button>
                    <button className="a-btn" onClick={() => setWeek(addDays(week, 7))}>
                        Săpt. următoare ›
                    </button>
                </div>
            </header>

            <div className={`a-schedule-layout ${selected ? 'has-panel' : ''}`}>
                {!state.data ? (
                    <Loading state={state} />
                ) : (
                    <div className="a-week">
                        {state.data.days.map((d) => (
                            <DayColumn key={d.day} d={d} teams={state.data.teams} selected={selected} onSelect={select} onChange={state.reload} />
                        ))}
                    </div>
                )}
                {selected && (
                    <BookingPanel
                        code={selected}
                        technicians={techs.data?.technicians || []}
                        onClose={() => select(null)}
                        onSaved={() => state.reload()}
                    />
                )}
            </div>
        </div>
    );
}

function DayColumn({ d, teams, selected, onSelect, onChange }) {
    const { name: svcName } = useAdminServices();
    const isToday = d.day === todayStr();
    const allBlocked = '*' in d.blocked;

    async function toggleBlock(slot) {
        const blocked = slot in d.blocked;
        if (!blocked && !window.confirm(`Blochezi ${slot === '*' ? 'toată ziua' : `ora ${slot}`} pe ${dayLabel(d.day)}? Clienții nu vor mai putea programa.`)) return;
        if (blocked) await api.admin.unblock(d.day, slot);
        else await api.admin.block(d.day, slot);
        onChange();
    }

    return (
        <section className={`a-day ${isToday ? 'is-today' : ''}`}>
            <header>
                <b>{dayLabel(d.day, { weekday: 'short' })}</b> {dayLabel(d.day, { day: 'numeric', month: 'short' })}
                {d.slots.length > 0 && (
                    <button className="a-link-btn" onClick={() => toggleBlock('*')} title={allBlocked ? 'Deblochează ziua' : 'Blochează ziua'}>
                        {allBlocked ? 'deblochează' : 'blochează'}
                    </button>
                )}
            </header>
            {d.slots.length === 0 && <p className="a-muted a-small a-closed">Închis</p>}
            {d.slots.map((slot) => {
                const items = d.bookings.filter((b) => b.slot === slot);
                const blocked = allBlocked || slot in d.blocked;
                return (
                    <div key={slot} className={`a-slot ${blocked ? 'is-blocked' : ''}`}>
                        <div className="a-slot-head">
                            <span>{slot}</span>
                            <span className="a-small a-muted">
                                {blocked ? 'blocat' : `${items.length}/${teams}`}
                                {!allBlocked && (
                                    <button className="a-link-btn" onClick={() => toggleBlock(slot)}>
                                        {slot in d.blocked ? '↺' : '⊘'}
                                    </button>
                                )}
                            </span>
                        </div>
                        {items.map((b) => (
                            <button key={b.code} className={`a-job status-${b.status} ${selected === b.code ? 'is-selected' : ''}`} onClick={() => onSelect(b.code)}>
                                <b>{svcName(b.service)}</b>
                                {b.units > 1 ? ` ×${b.units}` : ''}
                                <span>{b.full_name}</span>
                                <span className="a-small">{b.technician || '— tehnician'}</span>
                            </button>
                        ))}
                    </div>
                );
            })}
            {/* Lucrări mutate de manager pe ore din afara programului standard */}
            {d.bookings
                .filter((b) => !d.slots.includes(b.slot))
                .map((b) => (
                    <button key={b.code} className={`a-job status-${b.status}`} onClick={() => onSelect(b.code)}>
                        <b>
                            {b.slot} {svcName(b.service)}
                        </b>
                        <span>{b.full_name}</span>
                    </button>
                ))}
        </section>
    );
}

function BookingPanel({ code, technicians, onClose, onSaved }) {
    const state = useLoad(() => api.admin.booking(code), [code]);
    const { name: svcName } = useAdminServices();
    const { user } = useAdminUser();
    const [form, setForm] = useState(null);
    const [msg, setMsg] = useState(null);

    useEffect(() => {
        if (state.data) {
            const b = state.data.booking;
            setForm({ day: b.day, slot: b.slot, technicianId: b.technician_id || '', finalMdl: b.final_mdl ?? '', internalNotes: b.internal_notes || '' });
            setMsg(null);
        }
    }, [state.data]);

    if (!state.data || !form) return <aside className="a-panel"><Loading state={state} /></aside>;
    const b = state.data.booking;

    async function save(patch, ok = 'Salvat.') {
        setMsg(null);
        try {
            await api.admin.updateBooking(code, patch);
            setMsg(ok);
            state.reload();
            onSaved();
        } catch (err) {
            setMsg(err.message);
        }
    }

    return (
        <aside className="a-panel" aria-label={`Lucrarea ${b.code}`}>
            <div className="a-panel-head">
                <div>
                    <span className="a-code">{b.code}</span>
                    <h2>{svcName(b.service)}{b.units > 1 ? ` × ${b.units}` : ''}</h2>
                </div>
                <button className="a-close" onClick={onClose} aria-label="Închide">
                    ×
                </button>
            </div>
            <Status value={b.status} map={BOOKING_STATUS} />
            <p>
                <Link to={`/admin/clienti/${b.customer_id}`}>
                    <b>{b.full_name}</b>
                </Link>
                <br />
                <PhoneLink phone={b.phone} />
                <br />
                {b.address}
            </p>
            {b.order_code && (
                <p className="a-small">
                    Din comanda <Link to={`/admin/comenzi/${b.order_code}`}>{b.order_code}</Link>
                </p>
            )}
            <p className="a-small a-muted">Estimare: {b.estimate_mdl ? lei(b.estimate_mdl) : 'gratuit'}</p>
            {b.customer_notes && <p className="a-quote">{b.customer_notes}</p>}

            <div className="a-status-buttons">
                {b.status === 'new' && (
                    <button className="a-btn a-btn-primary" onClick={() => save({ status: 'confirmed' }, 'Confirmată.')}>
                        Confirmă
                    </button>
                )}
                {['confirmed', 'new'].includes(b.status) && (
                    <button className="a-btn" onClick={() => save({ status: 'in_progress' })}>
                        Începe lucrarea
                    </button>
                )}
                {b.status !== 'done' && b.status !== 'cancelled' && (
                    <button className="a-btn" onClick={() => save({ status: 'done', finalMdl: form.finalMdl === '' ? null : Number(form.finalMdl) }, 'Marcată ca efectuată.')}>
                        Efectuată
                    </button>
                )}
                {b.status !== 'cancelled' ? (
                    <button className="a-btn a-btn-danger" onClick={() => window.confirm('Anulezi lucrarea? Ora se eliberează.') && save({ status: 'cancelled' }, 'Anulată.')}>
                        Anulează
                    </button>
                ) : (
                    <button className="a-btn" onClick={() => save({ status: 'new' }, 'Redeschisă.')}>
                        Redeschide
                    </button>
                )}
            </div>

            <label className="a-field">
                <span>Tehnician</span>
                <select value={form.technicianId} onChange={(e) => setForm({ ...form, technicianId: e.target.value })}>
                    <option value="">— neatribuit —</option>
                    {technicians
                        .filter((t) => t.active || t.id === b.technician_id)
                        .map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.full_name}
                            </option>
                        ))}
                </select>
            </label>
            <div className="a-row">
                <label className="a-field">
                    <span>Ziua</span>
                    <input type="date" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} />
                </label>
                <label className="a-field">
                    <span>Ora</span>
                    <input type="time" step="1800" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })} />
                </label>
            </div>
            <label className="a-field">
                <span>Preț final (lei)</span>
                <input type="number" min="0" value={form.finalMdl} onChange={(e) => setForm({ ...form, finalMdl: e.target.value })} />
            </label>
            <label className="a-field">
                <span>Note interne</span>
                <textarea rows="3" value={form.internalNotes} onChange={(e) => setForm({ ...form, internalNotes: e.target.value })} />
            </label>
            <button
                className="a-btn a-btn-primary"
                onClick={() =>
                    save({
                        technicianId: form.technicianId ? Number(form.technicianId) : null,
                        day: form.day,
                        slot: form.slot,
                        finalMdl: form.finalMdl === '' ? null : Number(form.finalMdl),
                        internalNotes: form.internalNotes || null
                    })
                }
            >
                Salvează modificările
            </button>
            {msg && <p className="a-msg">{msg}</p>}
            {user.role === 'admin' && (
                <div className="a-danger-zone">
                    <button
                        className="a-btn a-btn-danger a-btn-small"
                        onClick={async () => {
                            if (!window.confirm(`Ștergi definitiv lucrarea ${b.code}? De obicei e suficient „Anulează”.`)) return;
                            await api.admin.deleteBooking(b.code);
                            onSaved();
                            onClose();
                        }}
                    >
                        Șterge lucrarea
                    </button>
                </div>
            )}
        </aside>
    );
}
