import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useLang, useGo, fmtLei } from '../i18n';
import { useCart } from '../context/CartContext';
import { useSite } from '../context/SiteContext';
import SlotPicker from '../components/SlotPicker';
import CustomerFields, { emptyCustomer, validateCustomer, serverFieldErrors, customerPayload } from '../components/CustomerFields';


export default function CartPage() {
    const { t, p, lang } = useLang();
    const go = useGo();
    const cart = useCart();
    const { pricing } = useSite();
    // Aceeași regulă ca pe server (services.js → installationPrice), cu prețurile din Setări
    const installFor = (btu) => (btu >= pricing.largeFromBtu ? pricing.installLarge : pricing.installSmall);
    const [withInstall, setWithInstall] = useState(true);
    const [schedule, setSchedule] = useState(false);
    const [when, setWhen] = useState({ day: null, slot: null });
    const [customer, setCustomer] = useState(emptyCustomer);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState(null);
    const [sending, setSending] = useState(false);

    if (cart.items.length === 0) {
        return (
            <div className="page wrap empty">
                <h1>{t.cart.title}</h1>
                <p>{t.cart.empty}</p>
                <Link to={p('/catalog')} className="btn btn-primary">
                    {t.cart.browse}
                </Link>
            </div>
        );
    }

    const productsMdl = cart.items.reduce((s, i) => s + i.product.priceMdl * i.qty, 0);
    const installMdl = withInstall ? cart.items.reduce((s, i) => s + installFor(i.product.btu) * i.qty, 0) : 0;

    async function submit(e) {
        e.preventDefault();
        setFormError(null);
        const errs = validateCustomer(customer, t);
        setErrors(errs);
        if (Object.keys(errs).length) return;
        if (withInstall && schedule && !when.slot) {
            setFormError(t.booking.pickTime);
            return;
        }
        setSending(true);
        try {
            const res = await api.createOrder({
                customer: customerPayload(customer),
                address: customer.address.trim(),
                notes: customer.notes.trim() || undefined,
                items: cart.items.map((i) => ({ productId: i.product.id, qty: i.qty })),
                withInstallation: withInstall,
                ...(withInstall && schedule && when.slot ? { installDay: when.day, installSlot: when.slot } : {}),
                lang,
                website: customer.website || undefined
            });
            cart.clear();
            go('/multumim', { state: { kind: 'order', code: res.code, totalMdl: res.totalMdl, booking: res.booking } });
        } catch (err) {
            const fe = serverFieldErrors(err, t);
            if (fe) setErrors(fe);
            else setFormError(err.status === 409 ? err.message : t.common.error);
        } finally {
            setSending(false);
        }
    }

    return (
        <div className="page">
            <div className="wrap booking-layout">
                <form className="booking-form" onSubmit={submit} noValidate>
                    <h1>{t.cart.title}</h1>

                    <ul className="cart-list">
                        {cart.items.map(({ product: pr, qty }) => (
                            <li key={pr.id} className="cart-item">
                                <div>
                                    <Link to={p(`/catalog/${pr.slug}`)} className="cart-title">
                                        {pr.title}
                                    </Link>
                                    <p className="muted">
                                        {pr.btu} BTU · {fmtLei(pr.priceMdl)} {t.common.lei}
                                    </p>
                                </div>
                                <div className="stepper" role="group" aria-label={t.cart.qty}>
                                    <button type="button" onClick={() => cart.setQty(pr.id, qty - 1)} disabled={qty <= 1} aria-label="−">
                                        −
                                    </button>
                                    <output>{qty}</output>
                                    <button type="button" onClick={() => cart.setQty(pr.id, qty + 1)} aria-label="+">
                                        +
                                    </button>
                                </div>
                                <button type="button" className="text-link danger" onClick={() => cart.remove(pr.id)}>
                                    {t.cart.remove}
                                </button>
                            </li>
                        ))}
                    </ul>

                    <section className="form-step">
                        <label className="toggle-row">
                            <input type="checkbox" checked={withInstall} onChange={(e) => setWithInstall(e.target.checked)} />
                            <span>
                                <b>{t.cart.withInstall}</b>
                                <small>{t.cart.withInstallHint}</small>
                            </span>
                        </label>
                        {withInstall && (
                            <label className="toggle-row">
                                <input type="checkbox" checked={schedule} onChange={(e) => setSchedule(e.target.checked)} />
                                <span>
                                    <b>{t.cart.scheduleNow}</b>
                                </span>
                            </label>
                        )}
                        {withInstall && schedule && <SlotPicker value={when} onChange={setWhen} />}
                    </section>

                    <section className="form-step">
                        <h2>{t.cart.yourData}</h2>
                        <CustomerFields value={customer} onChange={setCustomer} errors={errors} idPrefix="co" />
                    </section>

                    {formError && (
                        <p className="form-error" role="alert">
                            {formError}
                        </p>
                    )}
                    <p className="muted pay-note">{t.cart.payNote}</p>
                    <button type="submit" className="btn btn-primary btn-large btn-block-mobile" disabled={sending}>
                        {sending ? t.common.loading : t.cart.submit}
                    </button>
                </form>

                <aside className="summary">
                    <h2>{t.cart.total}</h2>
                    <dl>
                        <div>
                            <dt>{t.cart.products}</dt>
                            <dd>
                                {fmtLei(productsMdl)} {t.common.lei}
                            </dd>
                        </div>
                        {withInstall && (
                            <div>
                                <dt>{t.cart.installation}</dt>
                                <dd>
                                    {fmtLei(installMdl)} {t.common.lei}
                                </dd>
                            </div>
                        )}
                        <div className="summary-total">
                            <dt>{t.cart.total}</dt>
                            <dd>
                                {fmtLei(productsMdl + installMdl)} {t.common.lei}
                            </dd>
                        </div>
                    </dl>
                </aside>
            </div>
        </div>
    );
}
