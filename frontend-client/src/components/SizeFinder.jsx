// Calculatorul din pagina principală: suprafața camerei → puterea recomandată → aparatele potrivite.
import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useLang, fmtLei, fmtBtu, btuForArea } from '../i18n';

export default function SizeFinder() {
    const { t, p } = useLang();
    const [area, setArea] = useState(25);
    const [all, setAll] = useState(null);
    const id = useId();

    useEffect(() => {
        api.products({ limit: 48, sort: 'price_asc' })
            .then((d) => setAll(d.products))
            .catch(() => setAll([]));
    }, []);

    const btu = btuForArea(area);
    const matches = (all || []).filter((x) => x.btu === btu);
    const pct = ((area - 10) / (80 - 10)) * 100;

    return (
        <section className="finder" aria-labelledby={`${id}-title`}>
            <h2 id={`${id}-title`} className="finder-title">
                {t.home.finderTitle}
            </h2>
            <p className="finder-hint">{t.home.finderHint}</p>

            <div className="finder-readout" aria-live="polite">
                <output htmlFor={`${id}-range`} className="finder-area">
                    {area}
                    <small>{t.common.m2}</small>
                </output>
                <span className="finder-arrow" aria-hidden="true" />
                <span className="finder-btu">
                    {btu ? (
                        <>
                            {fmtBtu(btu)}
                            <small>BTU</small>
                        </>
                    ) : (
                        '24 000+'
                    )}
                </span>
            </div>

            <input
                id={`${id}-range`}
                className="finder-range"
                type="range"
                min="10"
                max="80"
                step="1"
                value={area}
                style={{ '--pct': `${pct}%` }}
                onChange={(e) => setArea(Number(e.target.value))}
                aria-label={t.catalog.area}
            />
            <div className="finder-scale" aria-hidden="true">
                <span>10</span>
                <span>25</span>
                <span>45</span>
                <span>80 {t.common.m2}</span>
            </div>

            <div className="finder-results">
                {all === null ? (
                    <p className="muted">{t.common.loading}</p>
                ) : btu && matches.length ? (
                    <>
                        <p className="finder-count">{t.home.matches(matches.length)}</p>
                        <ul className="finder-list">
                            {matches.slice(0, 3).map((m) => (
                                <li key={m.id}>
                                    <Link to={p(`/catalog/${m.slug}`)}>
                                        <span>
                                            <b>{m.brand}</b> {m.series || m.model}
                                            {m.inverter && <em className="tag">{t.common.inverter}</em>}
                                        </span>
                                        <span className="finder-price">
                                            {fmtLei(m.priceMdl)} {t.common.lei}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <Link className="text-link" to={p(`/catalog?btu=${btu}`)}>
                            {t.home.seeAll}
                        </Link>
                    </>
                ) : (
                    <p className="finder-none">
                        {t.home.noMatch}{' '}
                        <Link className="text-link" to={p('/contact')}>
                            {t.nav.contact}
                        </Link>
                    </p>
                )}
            </div>
        </section>
    );
}
