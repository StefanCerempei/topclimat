// Panoul de administrare / CRM (doar în română). Se încarcă separat de site.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import Logo from '../components/Logo';
import LoginPage from './LoginPage';
import DashboardPage from './DashboardPage';
import OrdersPage, { OrderDetailPage } from './OrdersPage';
import BookingsPage from './BookingsPage';
import CustomersPage, { CustomerDetailPage } from './CustomersPage';
import ProductsPage from './ProductsPage';
import TeamPage from './TeamPage';
import SettingsPage from './SettingsPage';
import './Admin.css';

const AuthCtx = createContext(null);
export const useAdminUser = () => useContext(AuthCtx);

// Serviciile (din Setări), pentru numele afișate în calendar, clienți, comenzi
const ServicesCtx = createContext({ list: [], name: (c) => c, reload: () => {} });
export const useAdminServices = () => useContext(ServicesCtx);

function ServicesProvider({ children }) {
    const [list, setList] = useState([]);
    const reload = useCallback(() => {
        api.admin
            .services()
            .then((d) => setList(d.services))
            .catch(() => {});
    }, []);
    useEffect(reload, [reload]);
    const name = (code) => list.find((s) => s.code === code)?.nameRo || code;
    return <ServicesCtx.Provider value={{ list, name, reload }}>{children}</ServicesCtx.Provider>;
}

export default function AdminApp() {
    const [user, setUser] = useState(undefined); // undefined = verificăm sesiunea

    useEffect(() => {
        document.title = 'Panou — Top Climat MD';
        api.me()
            .then((d) => setUser(d.user))
            .catch(() => setUser(null));
    }, []);

    if (user === undefined) return <div className="admin-boot">Se încarcă…</div>;
    if (!user) return <LoginPage onLogin={setUser} />;

    return (
        <AuthCtx.Provider value={{ user, setUser }}>
            <ServicesProvider>
            <Shell>
                <Routes>
                    <Route index element={<DashboardPage />} />
                    <Route path="comenzi" element={<OrdersPage />} />
                    <Route path="comenzi/:code" element={<OrderDetailPage />} />
                    <Route path="programari" element={<BookingsPage />} />
                    <Route path="clienti" element={<CustomersPage />} />
                    <Route path="clienti/:id" element={<CustomerDetailPage />} />
                    <Route path="produse" element={<ProductsPage />} />
                    <Route path="echipa" element={<TeamPage />} />
                    <Route path="setari" element={<SettingsPage />} />
                    <Route path="*" element={<Navigate to="/admin" replace />} />
                </Routes>
            </Shell>
            </ServicesProvider>
        </AuthCtx.Provider>
    );
}

function Shell({ children }) {
    const { user, setUser } = useAdminUser();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);

    const links = [
        ['/admin', 'Acasă', true],
        ['/admin/programari', 'Lucrări'],
        ['/admin/comenzi', 'Comenzi'],
        ['/admin/clienti', 'Clienți'],
        ['/admin/produse', 'Produse'],
        ['/admin/echipa', 'Echipă'],
        ['/admin/setari', 'Setări site']
    ];

    async function logout() {
        await api.logout().catch(() => {});
        setUser(null);
        navigate('/admin');
    }

    return (
        <div className="admin">
            <aside className={`a-side ${open ? 'is-open' : ''}`}>
                <div className="a-brand">
                    <Logo light />
                </div>
                <nav className="a-nav" onClick={() => setOpen(false)}>
                    {links.map(([to, label, end]) => (
                        <NavLink key={to} to={to} end={end}>
                            {label}
                        </NavLink>
                    ))}
                </nav>
                <div className="a-user">
                    <span>{user.fullName}</span>
                    <small>{user.email}</small>
                    <div className="a-user-actions">
                        <a href="/" target="_blank" rel="noopener">
                            Vezi site-ul
                        </a>
                        <button type="button" onClick={logout}>
                            Ieși
                        </button>
                    </div>
                </div>
            </aside>
            <div className="a-main">
                <div className="a-topbar">
                    <button type="button" className="a-menu" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
                        Meniu
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}
