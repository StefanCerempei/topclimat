import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useLang, fmtLei, useCompany, serviceName } from '../i18n';
import SizeFinder from '../components/SizeFinder';
import ProductCard from '../components/ProductCard';
import { useServices } from './ServicesPage';

export default function HomePage() {
    const { t, p, lang } = useLang();
    const COMPANY = useCompany();
    const [featured, setFeatured] = useState(null);
    const services = useServices();

    useEffect(() => {
        api.products({ sort: 'popular', limit: 4 })
            .then((d) => setFeatured(d.products))
            .catch(() => setFeatured([]));
    }, []);

    return (
        <>
            <section className="hero">
                <div className="wrap hero-grid">
                    <div className="hero-copy">
                        <h1 className="hero-title">{t.home.title}</h1>
                        <p className="hero-lead">{t.home.lead}</p>
                        <div className="hero-actions">
                            <Link to={p('/catalog')} className="btn btn-primary btn-large">
                                {t.nav.catalog}
                            </Link>
                            <Link to={p('/programare')} className="btn btn-ghost btn-large">
                                {t.nav.booking}
                            </Link>
                        </div>
                        <p className="hero-heat">{t.home.heatNote}</p>
                    </div>
                    <SizeFinder />
                </div>
            </section>

            <section className="trust">
                <div className="wrap trust-row">
                    {t.home.trust.map(([title, text]) => (
                        <div key={title} className="trust-item">
                            <b>{title}</b>
                            <span>{text}</span>
                        </div>
                    ))}
                </div>
            </section>

            <section className="section">
                <div className="wrap">
                    <div className="section-head">
                        <h2>{t.home.featuredTitle}</h2>
                        <Link to={p('/catalog')} className="text-link">
                            {t.nav.catalog}
                        </Link>
                    </div>
                    <div className="product-grid">
                        {featured === null
                            ? Array.from({ length: 4 }, (_, i) => <div key={i} className="product-card skeleton" />)
                            : featured.map((pr) => <ProductCard key={pr.id} product={pr} />)}
                    </div>
                </div>
            </section>

            <section className="section section-tint">
                <div className="wrap services-split">
                    <div>
                        <h2>{t.home.servicesTitle}</h2>
                        <p className="section-lead">{t.home.servicesLead}</p>
                        <Link to={p('/servicii')} className="text-link">
                            {t.nav.services}
                        </Link>
                    </div>
                    <ul className="price-list">
                        {services.map((s) => (
                            <li key={s.code}>
                                <Link to={p(`/programare?serviciu=${s.code}`)}>
                                    <span className="price-list-name">{serviceName(s, lang)}</span>
                                    <span className="price-list-dots" aria-hidden="true" />
                                    <span className="price-list-price">
                                        {s.fromMdl ? `${t.common.from} ${fmtLei(s.fromMdl)} ${t.common.lei}` : t.common.free}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="section">
                <div className="wrap">
                    <h2>{t.home.howTitle}</h2>
                    <ol className="steps">
                        {t.home.how.map(([title, text]) => (
                            <li key={title}>
                                <h3>{title}</h3>
                                <p>{text}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <section className="cta-band">
                <div className="wrap cta-row">
                    <div>
                        <h2>{t.home.ctaTitle}</h2>
                        <p>{t.home.ctaText}</p>
                    </div>
                    <div className="cta-actions">
                        <Link to={p('/programare?serviciu=survey')} className="btn btn-light btn-large">
                            {t.home.ctaBook}
                        </Link>
                        <a href={`tel:${COMPANY.phone}`} className="cta-phone">
                            {COMPANY.phoneLabel}
                        </a>
                    </div>
                </div>
            </section>
        </>
    );
}
