import { Link } from 'react-router-dom';
import { useLang, fmtLei, fmtBtu } from '../i18n';
import { useCart } from '../context/CartContext';
import AcUnit from './AcUnit';

export default function ProductCard({ product }) {
    const { t, p } = useLang();
    const cart = useCart();
    const inCart = cart.has(product.id);
    const url = p(`/catalog/${product.slug}`);

    return (
        <article className="product-card">
            <Link to={url} className="product-media" tabIndex={-1} aria-hidden="true">
                {product.imageUrl ? (
                    <img src={product.imageUrl} alt="" loading="lazy" />
                ) : (
                    <AcUnit brand={product.brand} btu={product.btu} inverter={product.inverter} />
                )}
                <span className={`energy energy-${product.energyClass.replace(/\+/g, 'p')}`}>{product.energyClass}</span>
            </Link>
            <div className="product-body">
                <p className="product-brand">
                    {product.brand}
                    {product.series ? ` ${product.series}` : ''}
                </p>
                <h3 className="product-title">
                    <Link to={url}>{product.model}</Link>
                </h3>
                <dl className="product-specs">
                    <div>
                        <dt>BTU</dt>
                        <dd>{fmtBtu(product.btu)}</dd>
                    </div>
                    <div>
                        <dt>{t.common.m2}</dt>
                        <dd>
                            {t.common.upTo} {product.areaM2}
                        </dd>
                    </div>
                    <div>
                        <dt>{t.product.type}</dt>
                        <dd>{product.inverter ? t.common.inverter : t.common.onOff}</dd>
                    </div>
                </dl>
                <div className="product-foot">
                    <p className="price">
                        {product.oldPriceMdl ? <s>{fmtLei(product.oldPriceMdl)}</s> : null}
                        <span>{fmtLei(product.priceMdl)}</span> {t.common.lei}
                    </p>
                    <button
                        type="button"
                        className={`btn btn-small ${inCart ? 'btn-ghost' : 'btn-primary'}`}
                        disabled={product.stock === 'out'}
                        onClick={() => cart.add(product)}
                        aria-pressed={inCart}
                    >
                        {inCart ? `✓ ${t.common.added}` : t.common.addToCart}
                    </button>
                </div>
            </div>
        </article>
    );
}
