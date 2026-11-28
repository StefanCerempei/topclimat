import { useState } from 'react';
import { api } from '../api/client';
import { useLoad, Loading, lei } from './shared';

const EMPTY = {
    brand: '', series: '', model: '', btu: 9000, areaM2: 25, energyClass: 'A++', inverter: true, wifi: false,
    priceMdl: '', oldPriceMdl: '', stock: 'in_stock', imageUrl: '', descriptionRo: '', descriptionRu: '', featured: false, active: true
};

const STOCK = { in_stock: 'În stoc', on_order: 'La comandă', out: 'Epuizat' };

export default function ProductsPage() {
    const state = useLoad(() => api.admin.products(), []);
    const [editing, setEditing] = useState(null); // null | 'new' | produs

    return (
        <div className="a-page">
            <header className="a-head a-head-row">
                <h1>Produse</h1>
                <button className="a-btn a-btn-primary" onClick={() => setEditing('new')}>
                    Adaugă produs
                </button>
            </header>
            {editing && (
                <ProductForm
                    product={editing === 'new' ? null : editing}
                    onClose={() => setEditing(null)}
                    onSaved={() => {
                        setEditing(null);
                        state.reload();
                    }}
                />
            )}
            {!state.data ? (
                <Loading state={state} />
            ) : (
                <div className="a-table-wrap">
                    <table className="a-table">
                        <thead>
                            <tr>
                                <th>Produs</th>
                                <th className="num">BTU</th>
                                <th>Clasă</th>
                                <th className="num">Preț</th>
                                <th>Stoc</th>
                                <th>Pe site</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {state.data.products.map((p) => (
                                <tr key={p.id} className={p.active ? '' : 'is-muted'}>
                                    <td>
                                        <b>{p.brand}</b> {p.series} <span className="a-muted">{p.model}</span>
                                        {p.featured && <span className="a-pill">recomandat</span>}
                                    </td>
                                    <td className="num">{p.btu}</td>
                                    <td>{p.energyClass}</td>
                                    <td className="num">{lei(p.priceMdl)}</td>
                                    <td>{STOCK[p.stock]}</td>
                                    <td>{p.active ? 'da' : 'ascuns'}</td>
                                    <td>
                                        <button className="a-btn a-btn-small" onClick={() => setEditing(p)}>
                                            Editează
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

function ProductForm({ product, onClose, onSaved }) {
    const [f, setF] = useState(() =>
        product
            ? {
                  ...EMPTY,
                  ...product,
                  series: product.series || '',
                  oldPriceMdl: product.oldPriceMdl ?? '',
                  imageUrl: product.imageUrl || '',
                  descriptionRo: product.descriptionRo || '',
                  descriptionRu: product.descriptionRu || ''
              }
            : EMPTY
    );
    const [err, setErr] = useState(null);
    const set = (k, cast) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : cast ? cast(e.target.value) : e.target.value });

    async function submit(e) {
        e.preventDefault();
        setErr(null);
        const body = {
            brand: f.brand,
            series: f.series || undefined,
            model: f.model,
            btu: Number(f.btu),
            areaM2: Number(f.areaM2),
            energyClass: f.energyClass,
            inverter: f.inverter,
            wifi: f.wifi,
            priceMdl: Number(f.priceMdl),
            oldPriceMdl: f.oldPriceMdl === '' ? null : Number(f.oldPriceMdl),
            stock: f.stock,
            imageUrl: f.imageUrl || undefined,
            descriptionRo: f.descriptionRo || undefined,
            descriptionRu: f.descriptionRu || undefined,
            featured: f.featured,
            active: f.active
        };
        try {
            if (product) await api.admin.updateProduct(product.id, body);
            else await api.admin.createProduct(body);
            onSaved();
        } catch (e2) {
            setErr(e2.data?.fields ? `Verifică câmpurile: ${Object.keys(e2.data.fields).join(', ')}` : e2.message);
        }
    }

    return (
        <form className="a-card a-form-grid" onSubmit={submit}>
            <h2 className="a-span-all">{product ? `Editează: ${product.title}` : 'Produs nou'}</h2>
            <label className="a-field">
                <span>Producător</span>
                <input value={f.brand} onChange={set('brand')} required list="brands" />
                <datalist id="brands">
                    {['MDV', 'Midea', 'Hyundai', 'Vivax', 'Gree', 'Daikin', 'LG', 'Samsung'].map((b) => (
                        <option key={b} value={b} />
                    ))}
                </datalist>
            </label>
            <label className="a-field">
                <span>Serie</span>
                <input value={f.series} onChange={set('series')} placeholder="ex. Nordic Inverter" />
            </label>
            <label className="a-field a-span-2">
                <span>Model</span>
                <input value={f.model} onChange={set('model')} required />
            </label>
            <label className="a-field">
                <span>Putere (BTU)</span>
                <select value={f.btu} onChange={set('btu', Number)}>
                    {[7000, 9000, 12000, 18000, 24000, 36000, 48000].map((b) => (
                        <option key={b} value={b}>
                            {b}
                        </option>
                    ))}
                </select>
            </label>
            <label className="a-field">
                <span>Suprafață (m²)</span>
                <input type="number" min="5" max="300" value={f.areaM2} onChange={set('areaM2')} required />
            </label>
            <label className="a-field">
                <span>Clasă energetică</span>
                <select value={f.energyClass} onChange={set('energyClass')}>
                    {['A+++', 'A++', 'A+', 'A', 'B'].map((c) => (
                        <option key={c}>{c}</option>
                    ))}
                </select>
            </label>
            <label className="a-field">
                <span>Stoc</span>
                <select value={f.stock} onChange={set('stock')}>
                    {Object.entries(STOCK).map(([k, v]) => (
                        <option key={k} value={k}>
                            {v}
                        </option>
                    ))}
                </select>
            </label>
            <label className="a-field">
                <span>Preț (lei)</span>
                <input type="number" min="0" value={f.priceMdl} onChange={set('priceMdl')} required />
            </label>
            <label className="a-field">
                <span>Preț vechi (opțional)</span>
                <input type="number" min="0" value={f.oldPriceMdl} onChange={set('oldPriceMdl')} />
            </label>
            <label className="a-field a-span-2">
                <span>Link poză (https://… sau /uploads/…)</span>
                <input value={f.imageUrl} onChange={set('imageUrl')} />
            </label>
            <div className="a-checks a-span-all">
                <label>
                    <input type="checkbox" checked={f.inverter} onChange={set('inverter')} /> Inverter
                </label>
                <label>
                    <input type="checkbox" checked={f.wifi} onChange={set('wifi')} /> Wi-Fi
                </label>
                <label>
                    <input type="checkbox" checked={f.featured} onChange={set('featured')} /> Recomandat pe prima pagină
                </label>
                <label>
                    <input type="checkbox" checked={f.active} onChange={set('active')} /> Vizibil pe site
                </label>
            </div>
            <label className="a-field a-span-2">
                <span>Descriere (română)</span>
                <textarea rows="4" value={f.descriptionRo} onChange={set('descriptionRo')} />
            </label>
            <label className="a-field a-span-2">
                <span>Описание (русский)</span>
                <textarea rows="4" value={f.descriptionRu} onChange={set('descriptionRu')} />
            </label>
            {err && <p className="a-error a-span-all">{err}</p>}
            <div className="a-row a-span-all">
                <button className="a-btn a-btn-primary">{product ? 'Salvează produsul' : 'Adaugă produsul'}</button>
                <button type="button" className="a-btn" onClick={onClose}>
                    Renunță
                </button>
            </div>
        </form>
    );
}
