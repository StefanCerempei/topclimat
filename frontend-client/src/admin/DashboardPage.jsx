import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAdminServices } from './AdminApp';
import { useLoad, Loading, lei, dayLabel, dateTimeLabel, BOOKING_STATUS, ACTIVITY_KIND, Status, PhoneLink } from './shared';

export default function DashboardPage() {
    const state = useLoad(() => api.admin.stats(), []);
    const { name: svcName } = useAdminServices();
    if (!state.data) return <Loading state={state} />;
    const { orders, bookings, customers, upcoming, recent, today } = state.data;

    const tiles = [
        ['Comenzi noi', orders.newOrders, '/admin/comenzi?status=new', orders.newOrders > 0],
        ['Lucrări noi de confirmat', bookings.newBookings, '/admin/programari', bookings.newBookings > 0],
        ['Lucrări azi', bookings.today, '/admin/programari'],
        ['Lucrări în 7 zile', bookings.week, '/admin/programari'],
        ['Vânzări luna aceasta', lei(orders.salesMonth), '/admin/comenzi'],
        ['Clienți potențiali', customers.leads, '/admin/clienti?stage=lead']
    ];

    return (
        <div className="a-page">
            <header className="a-head">
                <h1>Bună ziua</h1>
                <p className="a-muted">{dayLabel(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            </header>

            <div className="a-tiles">
                {tiles.map(([label, value, to, hot]) => (
                    <Link key={label} to={to} className={`a-tile ${hot ? 'is-hot' : ''}`}>
                        <span className="a-tile-value">{value}</span>
                        <span className="a-tile-label">{label}</span>
                    </Link>
                ))}
            </div>

            <div className="a-two">
                <section className="a-card">
                    <div className="a-card-head">
                        <h2>Următoarele lucrări</h2>
                        <Link to="/admin/programari">Calendar</Link>
                    </div>
                    {upcoming.length === 0 ? (
                        <p className="a-muted">Nicio lucrare în următoarele 7 zile.</p>
                    ) : (
                        <ul className="a-list">
                            {upcoming.map((b) => (
                                <li key={b.code}>
                                    <div className="a-when">
                                        <b>{dayLabel(b.day)}</b>
                                        <span>{b.slot}</span>
                                    </div>
                                    <div className="a-grow">
                                        <b>{svcName(b.service)}</b>
                                        {b.units > 1 ? ` × ${b.units}` : ''} · {b.full_name}
                                        <div className="a-muted a-small">
                                            {b.address} · <PhoneLink phone={b.phone} />
                                        </div>
                                    </div>
                                    <div className="a-right">
                                        <Status value={b.status} map={BOOKING_STATUS} />
                                        <div className="a-small a-muted">{b.technician || 'fără tehnician'}</div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className="a-card">
                    <div className="a-card-head">
                        <h2>Activitate recentă</h2>
                        <Link to="/admin/clienti">Clienți</Link>
                    </div>
                    <ul className="a-feed">
                        {recent.map((a, i) => (
                            <li key={i}>
                                <span className={`a-kind a-kind-${a.kind}`}>{ACTIVITY_KIND[a.kind]}</span>
                                <div className="a-grow">
                                    <Link to={`/admin/clienti/${a.customer_id}`}>{a.full_name}</Link>
                                    <p>{a.body}</p>
                                </div>
                                <time className="a-small a-muted">{dateTimeLabel(a.created_at)}</time>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </div>
    );
}
