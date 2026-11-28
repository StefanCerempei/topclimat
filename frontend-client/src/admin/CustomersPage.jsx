import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAdminServices, useAdminUser } from './AdminApp';
import {
    useLoad, Loading, lei, dayLabel, dateTimeLabel, todayStr, addDays,
    STAGES, ACTIVITY_KIND, ORDER_STATUS, BOOKING_STATUS, Status, PhoneLink
} from './shared';

export default function CustomersPage() {
    const [params, setParams] = useSearchParams();
    const [q, setQ] = useState(params.get('q') || '');
    const stage = params.get('stage') || '';
    const state = useLoad(() => api.admin.customers({ q: params.get('q') || '', stage }), [params.toString()]);
    const [adding, setAdding] = useState(false);

    return (
        <div className="a-page">
            <header className="a-head a-head-row">
                <h1>Clienți</h1>
                <button className="a-btn a-btn-primary" onClick={() => setAdding((v) => !v)}>
                    {adding ? 'Renunță' : 'Adaugă client'}
                </button>
            </header>
            {adding && <NewCustomer onDone={() => setAdding(false)} />}
            <div className="a-toolbar">
                <div className="a-tabs" role="tablist">
                    {[['', 'Toți'], ...Object.entries(STAGES)].map(([k, v]) => (
                        <button key={k} role="tab" aria-selected={stage === k} className={stage === k ? 'is-active' : ''} onClick={() => setParams({ ...(k ? { stage: k } : {}), ...(q ? { q } : {}) })}>
                            {v}
                        </button>
                    ))}
                </div>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        setParams({ ...(stage ? { stage } : {}), ...(q ? { q } : {}) });
                    }}
                >
                    <input className="a-search" type="search" placeholder="Nume, telefon, email, adresă" value={q} onChange={(e) => setQ(e.target.value)} />
                </form>
            </div>
            {!state.data ? (
                <Loading state={state} />
            ) : state.data.customers.length === 0 ? (
                <p className="a-empty">Niciun client găsit.</p>
            ) : (
                <div className="a-table-wrap">
                    <table className="a-table">
                        <thead>
                            <tr>
                                <th>Nume</th>
                                <th>Telefon</th>
                                <th>Etapă</th>
                                <th className="num">Comenzi</th>
                                <th className="num">Lucrări</th>
                                <th className="num">Cumpărat</th>
                                <th>Ultima activitate</th>
                            </tr>
                        </thead>
                        <tbody>
                            {state.data.customers.map((c) => (
                                <tr key={c.id}>
                                    <td>
                                        <Link to={`/admin/clienti/${c.id}`}>
                                            <b>{c.full_name}</b>
                                        </Link>
                                        {c.address && <div className="a-small a-muted a-clip">{c.address}</div>}
                                    </td>
                                    <td>
                                        <PhoneLink phone={c.phone} />
                                    </td>
                                    <td>
                                        <Status value={c.stage} map={STAGES} />
                                    </td>
                                    <td className="num">{c.orders_count}</td>
                                    <td className="num">{c.bookings_count}</td>
                                    <td className="num">{c.spent_mdl ? lei(c.spent_mdl) : '—'}</td>
                                    <td className="a-small a-muted">{dateTimeLabel(c.last_activity)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

function NewCustomer({ onDone }) {
    const navigate = useNavigate();
    const [f, setF] = useState({ fullName: '', phone: '', email: '', address: '', source: 'telefon' });
    const [err, setErr] = useState(null);
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

    async function submit(e) {
        e.preventDefault();
        try {
            const { id } = await api.admin.createCustomer({ ...f, email: f.email || undefined });
            onDone();
            navigate(`/admin/clienti/${id}`);
        } catch (e2) {
            setErr(e2.data?.fields ? `Verifică: ${Object.keys(e2.data.fields).join(', ')}` : e2.message);
        }
    }

    return (
        <form className="a-card a-form-grid" onSubmit={submit}>
            <label className="a-field">
                <span>Nume</span>
                <input value={f.fullName} onChange={set('fullName')} required />
            </label>
            <label className="a-field">
                <span>Telefon</span>
                <input value={f.phone} onChange={set('phone')} required placeholder="0XX XXX XXX" />
            </label>
            <label className="a-field">
                <span>Email</span>
                <input type="email" value={f.email} onChange={set('email')} />
            </label>
            <label className="a-field">
                <span>Adresă</span>
                <input value={f.address} onChange={set('address')} />
            </label>
            <label className="a-field">
                <span>Sursă</span>
                <select value={f.source} onChange={set('source')}>
                    <option value="telefon">Telefon</option>
                    <option value="recomandare">Recomandare</option>
                    <option value="facebook">Facebook</option>
                    <option value="instagram">Instagram</option>
                    <option value="showroom">Showroom</option>
                    <option value="altele">Altele</option>
                </select>
            </label>
            <div className="a-field a-field-end">
                <button className="a-btn a-btn-primary">Salvează clientul</button>
            </div>
            {err && <p className="a-error">{err}</p>}
        </form>
    );
}

export function CustomerDetailPage() {
    const { id } = useParams();
    const state = useLoad(() => api.admin.customer(id), [id]);
    const { name: svcName } = useAdminServices();
    const { user } = useAdminUser();
    const navigate = useNavigate();
    const [edit, setEdit] = useState(null);
    const [note, setNote] = useState({ kind: 'call', body: '' });
    const [msg, setMsg] = useState(null);
    const [newJob, setNewJob] = useState(false);

    useEffect(() => {
        if (state.data) {
            const c = state.data.customer;
            setEdit({ fullName: c.full_name, email: c.email || '', address: c.address || '', stage: c.stage, notes: c.notes || '' });
        }
    }, [state.data]);

    if (!state.data || !edit) return <Loading state={state} />;
    const { customer: c, orders, bookings, activities } = state.data;

    async function saveCustomer() {
        setMsg(null);
        try {
            await api.admin.updateCustomer(c.id, { ...edit, email: edit.email || undefined, address: edit.address || null, notes: edit.notes || null });
            setMsg('Datele clientului au fost salvate.');
            state.reload();
        } catch (e) {
            setMsg(e.message);
        }
    }

    async function addNote(e) {
        e.preventDefault();
        if (!note.body.trim()) return;
        await api.admin.addActivity(c.id, note.kind, note.body.trim());
        setNote({ ...note, body: '' });
        state.reload();
    }

    return (
        <div className="a-page">
            <Link to="/admin/clienti" className="a-back">
                ← Clienți
            </Link>
            <header className="a-head a-head-row">
                <div>
                    <h1>{c.full_name}</h1>
                    <p className="a-muted">
                        <PhoneLink phone={c.phone} /> · client din {dayLabel(c.created_at, { day: 'numeric', month: 'long', year: 'numeric' })} · sursă: {c.source}
                    </p>
                </div>
                <Status value={c.stage} map={STAGES} />
            </header>

            <div className="a-two a-two-wide">
                <div>
                    <section className="a-card">
                        <h2>Istoric</h2>
                        <form className="a-note-form" onSubmit={addNote}>
                            <select value={note.kind} onChange={(e) => setNote({ ...note, kind: e.target.value })} aria-label="Tip">
                                <option value="call">Apel</option>
                                <option value="note">Notă</option>
                            </select>
                            <input value={note.body} onChange={(e) => setNote({ ...note, body: e.target.value })} placeholder="Ce s-a discutat?" aria-label="Text" />
                            <button className="a-btn a-btn-primary">Adaugă</button>
                        </form>
                        <ul className="a-feed">
                            {activities.map((a) => (
                                <li key={a.id}>
                                    <span className={`a-kind a-kind-${a.kind}`}>{ACTIVITY_KIND[a.kind]}</span>
                                    <div className="a-grow">
                                        <p>{a.body}</p>
                                        {a.created_by && <span className="a-small a-muted">{a.created_by}</span>}
                                    </div>
                                    <time className="a-small a-muted">{dateTimeLabel(a.created_at)}</time>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className="a-card">
                        <div className="a-card-head">
                            <h2>Lucrări</h2>
                            <button className="a-btn" onClick={() => setNewJob((v) => !v)}>
                                {newJob ? 'Renunță' : 'Programează lucrare'}
                            </button>
                        </div>
                        {newJob && (
                            <NewJob
                                customer={c}
                                onDone={() => {
                                    setNewJob(false);
                                    state.reload();
                                }}
                            />
                        )}
                        {bookings.length === 0 ? (
                            <p className="a-muted">Nicio lucrare.</p>
                        ) : (
                            <ul className="a-plain">
                                {bookings.map((b) => (
                                    <li key={b.id}>
                                        <Link to={`/admin/programari?cod=${b.code}`}>{b.code}</Link> · {svcName(b.service)} · {dayLabel(b.day)} {b.slot} ·{' '}
                                        <Status value={b.status} map={BOOKING_STATUS} />
                                        {b.final_mdl ? ` · ${lei(b.final_mdl)}` : ''}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section className="a-card">
                        <h2>Comenzi</h2>
                        {orders.length === 0 ? (
                            <p className="a-muted">Nicio comandă.</p>
                        ) : (
                            <ul className="a-plain">
                                {orders.map((o) => (
                                    <li key={o.id}>
                                        <Link to={`/admin/comenzi/${o.code}`}>{o.code}</Link> · {o.items_text} · {lei(o.total_mdl)} · <Status value={o.status} map={ORDER_STATUS} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>

                <section className="a-card">
                    <h2>Date client</h2>
                    <label className="a-field">
                        <span>Nume</span>
                        <input value={edit.fullName} onChange={(e) => setEdit({ ...edit, fullName: e.target.value })} />
                    </label>
                    <label className="a-field">
                        <span>Email</span>
                        <input type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
                    </label>
                    <label className="a-field">
                        <span>Adresă</span>
                        <input value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} />
                    </label>
                    <label className="a-field">
                        <span>Etapă</span>
                        <select value={edit.stage} onChange={(e) => setEdit({ ...edit, stage: e.target.value })}>
                            {Object.entries(STAGES).map(([k, v]) => (
                                <option key={k} value={k}>
                                    {v}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="a-field">
                        <span>Observații</span>
                        <textarea rows="4" value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} placeholder="Ex. preferă să fie sunat după 17:00" />
                    </label>
                    <button className="a-btn a-btn-primary" onClick={saveCustomer}>
                        Salvează
                    </button>
                    {msg && <p className="a-msg">{msg}</p>}
                    {user.role === 'admin' && (
                        <div className="a-danger-zone">
                            <button
                                className="a-btn a-btn-danger a-btn-small"
                                onClick={async () => {
                                    if (!window.confirm(`Ștergi definitiv clientul ${c.full_name}, cu toate comenzile, lucrările și istoricul lui?`)) return;
                                    await api.admin.deleteCustomer(c.id);
                                    navigate('/admin/clienti');
                                }}
                            >
                                Șterge clientul și datele lui
                            </button>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}

function NewJob({ customer, onDone }) {
    const { list: services } = useAdminServices();
    const [f, setF] = useState({ service: 'maintenance', units: 1, day: addDays(todayStr(), 1), slot: '10:00', address: customer.address || '', estimateMdl: '' });
    const [err, setErr] = useState(null);
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

    async function submit(e) {
        e.preventDefault();
        setErr(null);
        try {
            await api.admin.createBooking({
                customerId: customer.id,
                service: f.service,
                units: Number(f.units),
                day: f.day,
                slot: f.slot,
                address: f.address,
                estimateMdl: f.estimateMdl === '' ? null : Number(f.estimateMdl)
            });
            onDone();
        } catch (e2) {
            setErr(e2.message);
        }
    }

    return (
        <form className="a-form-grid a-inset" onSubmit={submit}>
            <label className="a-field">
                <span>Serviciu</span>
                <select value={f.service} onChange={set('service')}>
                    {services.map((s) => (
                        <option key={s.code} value={s.code}>
                            {s.nameRo}
                            {s.active ? '' : ' (ascuns)'}
                        </option>
                    ))}
                </select>
            </label>
            <label className="a-field">
                <span>Aparate</span>
                <input type="number" min="1" max="20" value={f.units} onChange={set('units')} />
            </label>
            <label className="a-field">
                <span>Ziua</span>
                <input type="date" value={f.day} onChange={set('day')} required />
            </label>
            <label className="a-field">
                <span>Ora</span>
                <input type="time" step="1800" value={f.slot} onChange={set('slot')} required />
            </label>
            <label className="a-field a-span-2">
                <span>Adresă</span>
                <input value={f.address} onChange={set('address')} required />
            </label>
            <label className="a-field">
                <span>Estimare (lei)</span>
                <input type="number" min="0" value={f.estimateMdl} onChange={set('estimateMdl')} />
            </label>
            <div className="a-field a-field-end">
                <button className="a-btn a-btn-primary">Programează</button>
            </div>
            {err && <p className="a-error">{err}</p>}
        </form>
    );
}
