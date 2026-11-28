import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useLang, useGo, fmtLei, fmtBtu } from '../i18n';
import { useCart } from '../context/CartContext';
import { useSite } from '../context/SiteContext';
import AcUnit from '../components/AcUnit';
import ProductCard from '../components/ProductCard';

export default function ProductPage() {
    const { slug } = useParams();
    const { t, p, lang } = useLang();
    const go = useGo();
    const cart = useCart();
    const { pricing } = useSite();
    const [data, setData] = useState(null);
    const [missing, setMissing] = useState(false);

    useEffect(() => {
        setData(null);
        setMissing(false);
        api.product(slug)
            .then(setData)
            .catch(() => setMissing(true));
    }, [slug]);

    useEffect(() => {
        if (data) document.title = `${data.product.title} — ${fmtLei(data.product.priceMdl)} ${t.common.lei} | Top Climat MD`;
    }, [data, t]);

    if (missing) {
        return (
            <div className="page wrap empty">
                <h1>{t.product.notFound}</h1>
                <Link to={p('/catalog')} className="btn btn-primary">
                    {t.product.toCatalog}
                </Link>
            </div>
        );
    }
    if (!data) return <div className="page wrap muted">{t.common.loading}</div>;

    const { product: pr, related, installationMdl } = data;
    const description = lang === 'ru' ? pr.descriptionRu || pr.descriptionRo : pr.descriptionRo;

    return (
        <div className="page">
            <div className="wrap">
                <nav className="crumbs" aria-label="Breadcrumb">
                    <Link to={p('/catalog')}>{t.nav.catalog}</Link>
                    <span aria-hidden="true">/</span>
                    <span>{pr.brand}</span>
                </nav>
                <div className="product-detail">
                    <div className="detail-media">
                        {pr.imageUrl ? <img src={pr.imageUrl} alt={pr.title} /> : <AcUnit brand={pr.brand} btu={pr.btu} inverter={pr.inverter} />}
                    </div>
                    <div className="detail-info">
                        <p className="product-brand">
                            {pr.brand} {pr.series}
                        </p>
                        <h1 className="detail-title">{pr.model}</h1>
                        <p className={`stock stock-${pr.stock}`}>{t.common.stock[pr.stock]}</p>

                        <p className="detail-price">
                            {pr.oldPriceMdl ? <s>{fmtLei(pr.oldPriceMdl)}</s> : null}
                            {fmtLei(pr.priceMdl)} <small>{t.common.lei}</small>
                        </p>
                        <p className="detail-install">
                            + {t.product.installation}: {fmtLei(installationMdl)} {t.common.lei}
                            <br />
                            <small className="muted">{t.product.installationNote}</small>
                        </p>

                        <div className="detail-actions">
                            <button
                                type="button"
                                className="btn btn-primary btn-large"
                                disabled={pr.stock === 'out'}
                                onClick={() => {
                                    if (!cart.has(pr.id)) cart.add(pr);
                                    go('/comanda');
                                }}
                            >
                                {t.common.orderNow}
                            </button>
                            <button type="button" className="btn btn-ghost btn-large" disabled={pr.stock === 'out' || cart.has(pr.id)} onClick={() => cart.add(pr)}>
                                {cart.has(pr.id) ? `✓ ${t.common.added}` : t.common.addToCart}
                            </button>
                        </div>
                        <ul className="detail-perks">
                            <li>{t.product.payOnDelivery}</li>
                            {pricing.freeDelivery && <li>{t.product.delivery}</li>}
                        </ul>

                        <h2 className="detail-h2">{t.product.specs}</h2>
                        <dl className="spec-table">
                            <div>
                                <dt>{t.product.power}</dt>
                                <dd>{fmtBtu(pr.btu)} BTU</dd>
                            </div>
                            <div>
                                <dt>{t.product.area}</dt>
                                <dd>
                                    {t.common.upTo} {pr.areaM2} {t.common.m2}
                                </dd>
                            </div>
                            <div>
                                <dt>{t.product.energy}</dt>
                                <dd>{pr.energyClass}</dd>
                            </div>
                            <div>
                                <dt>{t.product.type}</dt>
                                <dd>{pr.inverter ? t.common.inverter : t.common.onOff}</dd>
                            </div>
                            {pr.wifi && (
                                <div>
                                    <dt>Wi-Fi</dt>
                                    <dd>✓</dd>
                                </div>
                            )}
                        </dl>
                        {description && <div className="detail-desc">{description}</div>}
                    </div>
                </div>

                {related.length > 0 && (
                    <section className="section">
                        <h2>{t.product.related}</h2>
                        <div className="product-grid">
                            {related.map((r) => (
                                <ProductCard key={r.id} product={r} />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}
