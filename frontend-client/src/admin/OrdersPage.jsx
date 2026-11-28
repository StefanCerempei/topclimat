import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAdminServices, useAdminUser } from './AdminApp';
import { useLoad, Loading, lei, dateTimeLabel, dayLabel, ORDER_STATUS, BOOKING_STATUS, Status, PhoneLink } from './shared';

export default function OrdersPage() {
    const [params, setParams] = useSearchParams();
    const status = params.get('status') || '';
    const [q, setQ] = useState(params.get('q') || '');
    const state = useLoad(() => api.admin.orders({ status, q: params.get('q') || '' }), [status, params.get('q')]);

    return (
        <div className="a-page">
            <header className="a-head">
                <h1>Comenzi</h1>
            </header>
            <div className="a-toolbar">
                <div className="a-tabs" role="tablist">
                    {[['', 'Toate'], ...Object.entries(ORDER_STATUS)].map(([k, v]) => (
                        <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'is-active' : ''} onClick={() => setParams(k ? { status: k } : {})}>
                            {v}
                        </button>
                    ))}
                </div>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        setParams({ ...(status ? { status } : {}), ...(q ? { q } : {}) });
                    }}
                >
                    <input className="a-search" type="search" placeholder="Cod, nume sau telefon" value={q} onChange={(e) => setQ(e.target.value)} />
                </form>
            </div>
            {!state.data ? (
                <Loading state={state} />
            ) : state.data.orders.length === 0 ? (
                <p className="a-empty">Nicio comandă aici.</p>
            ) : (
                <div className="a-table-wrap">
                    <table className="a-table">
                        <thead>
                            <tr>
                                <th>Cod</th>
                                <th>Client</th>
                                <th>Produse</th>
                                <th className="num">Total</th>
                                <th>Status</th>
                                <th>Primită</th>
                            </tr>
                        </thead>
                        <tbody>
                            {state.data.orders.map((o) => (
                                <tr key={o.id}>
                                    <td>
                                        <Link to={`/admin/comenzi/${o.code}`} className="a-code">
                                            {o.code}
                                        </Link>
                                    </td>
                                    <td>
                                        <Link to={`/admin/clienti/${o.customer_id}`}>{o.full_name}</Link>
                                        <div className="a-small">
                                            <PhoneLink phone={o.phone} />
                                        </div>
                                    </td>
                                    <td className="a-clip">
                                        {o.items_text}
                                        {o.with_installation ? <span className="a-pill">+ montaj</span> : null}
                                    </td>
                                    <td className="num">{lei(o.total_mdl)}</td>
                                    <td>
                                        <Status value={o.status} map={ORDER_STATUS} />
                                    </td>
                                    <td className="a-muted a-small">{dateTimeLabel(o.created_at)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export function OrderDetailPage() {
    const { code } = useParams();
    const state = useLoad(() => api.admin.order(code), [code]);
    const { name: svcName } = useAdminServices();
    const { user } = useAdminUser();
    const navigate = useNavigate();
    const [notes, setNotes] = useState('');
    const [msg, setMsg] = useState(null);

    useEffect(() => {
        if (state.data) setNotes(state.data.order.internal_notes || '');
    }, [state.data]);

    if (!state.data) return <Loading state={state} />;
    const { order: o, items, bookings } = state.data;

    async function save(body, okText) {
        setMsg(null);
        try {
            await api.admin.updateOrder(code, body);
            setMsg(okText);
            state.reload();
        } catch (err) {
            setMsg(err.message);
        }
    }

    return (
        <div className="a-page">
            <Link to="/admin/comenzi" className="a-back">
                ← Comenzi
            </Link>
            <header className="a-head a-head-row">
                <div>
                    <h1>Comanda {o.code}</h1>
                    <p className="a-muted">Primită {dateTimeLabel(o.created_at)} · limba {o.lang.toUpperCase()}</p>
                </div>
                <Status value={o.status} map={ORDER_STATUS} />
            </header>

            <div className="a-two">
                <section className="a-card">
                    <h2>Produse</h2>
                    <table className="a-table a-table-plain">
                        <tbody>
                            {items.map((i) => (
                                <tr key={i.id}>
                                    <td>{i.title}</td>
                                    <td className="num">× {i.qty}</td>
                                    <td className="num">{lei(i.unit_price_mdl * i.qty)}</td>
                                </tr>
                            ))}
                            <tr>
                                <td>Montaj</td>
                                <td />
                                <td className="num">{o.with_installation ? lei(o.installation_mdl) : 'nu'}</td>
                            </tr>
                            <tr className="a-total">
                                <td>Total</td>
                                <td />
                                <td className="num">{lei(o.total_mdl)}</td>
                            </tr>
                        </tbody>
                    </table>
                    {bookings.length > 0 && (
                        <>
                            <h3>Lucrări legate</h3>
                            <ul className="a-plain">
                                {bookings.map((b) => (
                                    <li key={b.code}>
                                        <Link to={`/admin/programari?cod=${b.code}`}>{b.code}</Link> · {svcName(b.service)} · {dayLabel(b.day)} {b.slot} ·{' '}
                                        <Status value={b.status} map={BOOKING_STATUS} />
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                    {o.customer_notes && (
                        <>
                            <h3>Mențiunile clientului</h3>
                            <p className="a-quote">{o.customer_notes}</p>
                        </>
                    )}
                </section>

                <section className="a-card">
                    <h2>Client</h2>
                    <p>
                        <Link to={`/admin/clienti/${o.customer_id}`}>
                            <b>{o.full_name}</b>
                        </Link>
                        <br />
                        <PhoneLink phone={o.phone} />
                        {o.email && (
                            <>
                                <br />
                                <a href={`mailto:${o.email}`}>{o.email}</a>
                            </>
                        )}
                        <br />
                        {o.address}
                    </p>

                    <h2>Status</h2>
                    <div className="a-status-buttons">
                        {Object.entries(ORDER_STATUS).map(([k, v]) => (
                            <button key={k} className={`a-btn ${o.status === k ? 'a-btn-primary' : ''}`} disabled={o.status === k} onClick={() => save({ status: k }, `Status: ${v}`)}>
                                {v}
                            </button>
                        ))}
                    </div>

                    <h2>Note interne</h2>
                    <textarea className="a-textarea" rows="4" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Vizibile doar în panou" />
                    <button className="a-btn" onClick={() => save({ internalNotes: notes || null }, 'Notele au fost salvate.')}>
                        Salvează notele
                    </button>
                    {msg && <p className="a-msg">{msg}</p>}
                    {user.role === 'admin' && (
                        <div className="a-danger-zone">
                            <button
                                className="a-btn a-btn-danger"
                                onClick={async () => {
                                    if (!window.confirm(`Ștergi definitiv comanda ${o.code}? De obicei e suficient statusul „Anulată”.`)) return;
                                    await api.admin.deleteOrder(o.code);
                                    navigate('/admin/comenzi');
                                }}
                            >
                                Șterge comanda
                            </button>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}
