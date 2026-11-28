import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useLang, useCompany } from '../i18n';
import { useCart } from '../context/CartContext';
import Logo from './Logo';

export default function Layout() {
    const { t, p, lang, other } = useLang();
    const COMPANY = useCompany();
    const { count } = useCart();
    const { pathname } = useLocation();
    const [open, setOpen] = useState(false);

    // La schimbarea paginii: meniul mobil se închide, pagina urcă sus
    useEffect(() => {
        setOpen(false);
        window.scrollTo(0, 0);
    }, [pathname]);

    useEffect(() => {
        document.documentElement.lang = lang;
    }, [lang]);

    const links = [
        ['/catalog', t.nav.catalog],
        ['/servicii', t.nav.services],
        ['/programare', t.nav.booking],
        ['/contact', t.nav.contact]
    ];

    return (
        <div className="site">
            <a className="skip-link" href="#main">
                {lang === 'ru' ? 'К содержимому' : 'Sari la conținut'}
            </a>
            <header className="site-header">
                <div className="wrap header-row">
                    <Link to={p('/')} className="brand" aria-label="Top Climat MD">
                        <Logo />
                    </Link>
                    <nav className={`main-nav ${open ? 'is-open' : ''}`} aria-label={lang === 'ru' ? 'Меню' : 'Meniu'}>
                        {links.map(([to, label]) => (
                            <NavLink key={to} to={p(to)}>
                                {label}
                            </NavLink>
                        ))}
                        <a className="nav-phone-mobile" href={`tel:${COMPANY.phone}`}>
                            {COMPANY.phoneLabel}
                        </a>
                    </nav>
                    <div className="header-tools">
                        <Link to={other} className="lang-switch" hrefLang={lang === 'ru' ? 'ro' : 'ru'} lang={lang === 'ru' ? 'ro' : 'ru'}>
                            {lang === 'ru' ? 'RO' : 'RU'}
                        </Link>
                        <a className="header-phone" href={`tel:${COMPANY.phone}`}>
                            {COMPANY.phoneLabel}
                        </a>
                        <Link to={p('/comanda')} className="cart-link" aria-label={`${t.nav.cart}: ${count}`}>
                            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                                <path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L20.5 8H6.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                <circle cx="10" cy="20" r="1.4" fill="currentColor" />
                                <circle cx="17" cy="20" r="1.4" fill="currentColor" />
                            </svg>
                            {count > 0 && <span className="cart-count">{count}</span>}
                        </Link>
                        <button className="menu-toggle" aria-expanded={open} aria-label="Meniu" onClick={() => setOpen((v) => !v)}>
                            <span />
                            <span />
                        </button>
                    </div>
                </div>
            </header>

            <main id="main">
                <Outlet />
            </main>

            <footer className="site-footer">
                <div className="wrap footer-grid">
                    <div>
                        <Logo light />
                        <p className="footer-about">{t.footer.about}</p>
                    </div>
                    <nav className="footer-links" aria-label="Footer">
                        {links.map(([to, label]) => (
                            <Link key={to} to={p(to)}>
                                {label}
                            </Link>
                        ))}
                    </nav>
                    <div className="footer-contact">
                        <a href={`tel:${COMPANY.phone}`}>{COMPANY.phoneLabel}</a>
                        <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
                        <span>{t.hours}</span>
                        <span className="footer-social">
                            <a href={COMPANY.facebook} rel="noopener" target="_blank">
                                Facebook
                            </a>
                            <a href={COMPANY.instagram} rel="noopener" target="_blank">
                                Instagram
                            </a>
                        </span>
                    </div>
                </div>
                <div className="wrap footer-bottom">
                    © {new Date().getFullYear()} Top Climat MD. {t.footer.rights}
                </div>
            </footer>
        </div>
    );
}
