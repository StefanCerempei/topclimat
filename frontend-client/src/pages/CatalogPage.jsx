// Catalogul: filtrele stau în adresă (?brand=MDV&btu=9000), deci linkurile se pot trimite mai departe.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useLang, fmtBtu } from '../i18n';
import ProductCard from '../components/ProductCard';

const list = (v) => (v ? v.split(',').filter(Boolean) : []);

export default function CatalogPage() {
    const { t } = useLang();
    const [params, setParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [error, setError] = useState(false);
    const [filtersOpen, setFiltersOpen] = useState(false);

    const query = Object.fromEntries(params.entries());
    const key = params.toString();

    useEffect(() => {
        const ctrl = new AbortController();
        setError(false);
        api.products({ ...query, limit: 12 }, ctrl.signal)
            .then(setData)
            .catch((e) => e.name !== 'AbortError' && setError(true));
        return () => ctrl.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    const update = (patch) => {
        const next = new URLSearchParams(params);
        for (const [k, v] of Object.entries(patch)) {
            if (v === null || v === '' || (Array.isArray(v) && !v.length)) next.delete(k);
            else next.set(k, Array.isArray(v) ? v.join(',') : v);
        }
        if (!('page' in patch)) next.delete('page');
        setParams(next, { replace: true });
    };

    const toggle = (k, v) => {
        const cur = list(params.get(k));
        update({ [k]: cur.includes(String(v)) ? cur.filter((x) => x !== String(v)) : [...cur, String(v)] });
    };

    const f = data?.facets;
    const active = ['brand', 'btu', 'class', 'inverter', 'wifi'].some((k) => params.get(k));

    return (
        <div className="page">
            <div className="wrap">
                <header className="catalog-head">
                    <h1>{t.catalog.title}</h1>
                    {data && <p className="muted">{t.catalog.count(data.total)}</p>}
                </header>

                <div className="catalog-layout">
                    <aside className={`filters ${filtersOpen ? 'is-open' : ''}`} aria-label={t.catalog.filters}>
                        {f && (
                            <>
                                <fieldset>
                                    <legend>{t.catalog.power}</legend>
                                    <div className="chips">
                                        {f.btus.map((b) => (
                                            <label key={b} className="chip">
                                                <input type="checkbox" checked={list(params.get('btu')).includes(String(b))} onChange={() => toggle('btu', b)} />
                                                <span>{fmtBtu(b)}</span>
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>
                                <fieldset>
                                    <legend>{t.catalog.brand}</legend>
                                    {f.brands.map((b) => (
                                        <label key={b} className="check">
                                            <input type="checkbox" checked={list(params.get('brand')).includes(b)} onChange={() => toggle('brand', b)} />
                                            {b}
                                        </label>
                                    ))}
                                </fieldset>
                                <fieldset>
                                    <legend>{t.catalog.energy}</legend>
                                    <div className="chips">
                                        {f.classes.map((c) => (
                                            <label key={c} className="chip">
                                                <input type="checkbox" checked={list(params.get('class')).includes(c)} onChange={() => toggle('class', c)} />
                                                <span>{c}</span>
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>
                                <fieldset>
                                    <legend>{t.catalog.type}</legend>
                                    <label className="check">
                                        <input type="checkbox" checked={params.get('inverter') === '1'} onChange={(e) => update({ inverter: e.target.checked ? '1' : null })} />
                                        {t.catalog.onlyInverter}
                                    </label>
                                    <label className="check">
                                        <input type="checkbox" checked={params.get('wifi') === '1'} onChange={(e) => update({ wifi: e.target.checked ? '1' : null })} />
                                        {t.catalog.onlyWifi}
                                    </label>
                                </fieldset>
                                {active && (
                                    <button type="button" className="text-link" onClick={() => setParams({}, { replace: true })}>
                                        {t.catalog.reset}
                                    </button>
                                )}
                                <button type="button" className="btn btn-primary filters-done" onClick={() => setFiltersOpen(false)}>
                                    {t.catalog.showResults}
                                </button>
                            </>
                        )}
                    </aside>

                    <section>
                        <div className="catalog-bar">
                            <button type="button" className="btn btn-ghost btn-small filters-toggle" onClick={() => setFiltersOpen(true)}>
                                {t.catalog.filters}
                            </button>
                            <label className="sort">
                                <span>{t.catalog.sort}</span>
                                <select value={params.get('sort') || 'popular'} onChange={(e) => update({ sort: e.target.value === 'popular' ? null : e.target.value })}>
                                    {Object.entries(t.catalog.sorts).map(([k, v]) => (
                                        <option key={k} value={k}>
                                            {v}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        {error ? (
                            <p className="form-error">{t.common.error}</p>
                        ) : !data ? (
                            <div className="product-grid">
                                {Array.from({ length: 6 }, (_, i) => (
                                    <div key={i} className="product-card skeleton" />
                                ))}
                            </div>
                        ) : data.products.length === 0 ? (
                            <div className="empty">
                                <p>{t.catalog.empty}</p>
                                <button type="button" className="btn btn-ghost" onClick={() => setParams({}, { replace: true })}>
                                    {t.catalog.reset}
                                </button>
                            </div>
                        ) : (
                            <>
                                <div className="product-grid">
                                    {data.products.map((pr) => (
                                        <ProductCard key={pr.id} product={pr} />
                                    ))}
                                </div>
                                {data.pages > 1 && (
                                    <nav className="pager" aria-label="Pagini">
                                        <button type="button" className="btn btn-ghost btn-small" disabled={data.page <= 1} onClick={() => update({ page: data.page - 1 })}>
                                            {t.catalog.prev}
                                        </button>
                                        <span>
                                            {data.page} / {data.pages}
                                        </span>
                                        <button type="button" className="btn btn-ghost btn-small" disabled={data.page >= data.pages} onClick={() => update({ page: data.page + 1 })}>
                                            {t.catalog.next}
                                        </button>
                                    </nav>
                                )}
                            </>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
}
