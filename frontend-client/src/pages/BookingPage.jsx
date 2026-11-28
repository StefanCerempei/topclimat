// Programarea unei lucrări în 3 pași: serviciu → data și ora → datele clientului.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useLang, useGo, fmtLei, fmtDay, serviceName } from '../i18n';
import { useServices } from './ServicesPage';
import SlotPicker from '../components/SlotPicker';
import CustomerFields, { emptyCustomer, validateCustomer, serverFieldErrors, customerPayload } from '../components/CustomerFields';

export default function BookingPage() {
    const { t, lang } = useLang();
    const go = useGo();
    const services = useServices();
    const [params] = useSearchParams();
    const [service, setService] = useState(params.get('serviciu') || 'installation');
    const [units, setUnits] = useState(1);
    const [when, setWhen] = useState({ day: null, slot: null });
    const [customer, setCustomer] = useState(emptyCustomer);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState(null);
    const [sending, setSending] = useState(false);
    const [slotKey, setSlotKey] = useState(0);

    // Serviciul din link (?serviciu=…) sau primul din listă, dacă cel cerut nu mai există
    const svc = services.find((s) => s.code === service) || services[0];
    useEffect(() => {
        if (services.length && !services.some((s) => s.code === service)) setService(services[0].code);
    }, [services, service]);
    const estimate = svc ? (svc.perUnit ? svc.fromMdl * units : svc.fromMdl) : null;

    async function submit(e) {
        e.preventDefault();
        setFormError(null);
        if (!when.slot) {
            setFormError(t.booking.pickTime);
            return;
        }
        const errs = validateCustomer(customer, t);
        setErrors(errs);
        if (Object.keys(errs).length) return;
        setSending(true);
        try {
            const res = await api.createBooking({
                customer: customerPayload(customer),
                address: customer.address.trim(),
                notes: customer.notes.trim() || undefined,
                service: svc?.code,
                units: svc?.perUnit ? units : 1,
                day: when.day,
                slot: when.slot,
                lang,
                website: customer.website || undefined
            });
            go('/multumim', { state: { kind: 'booking', code: res.code, day: res.day, slot: res.slot } });
        } catch (err) {
            const fe = serverFieldErrors(err, t);
            if (fe) setErrors(fe);
            else setFormError(err.data?.code === 'SLOT_UNAVAILABLE' ? err.message : t.common.error);
            if (err.data?.code === 'SLOT_UNAVAILABLE') {
                setWhen({ day: when.day, slot: null });
                setSlotKey((k) => k + 1); // reîncarcă orele libere
            }
        } finally {
            setSending(false);
        }
    }

    return (
        <div className="page">
            <div className="wrap booking-layout">
                <form className="booking-form" onSubmit={submit} noValidate>
                    <header className="page-head">
                        <h1>{t.booking.title}</h1>
                        <p className="section-lead">{t.booking.lead}</p>
                    </header>

                    <section className="form-step">
                        <h2>
                            <span className="step-n">1</span> {t.booking.steps[0]}
                        </h2>
                        <div className="service-choices" role="radiogroup" aria-label={t.booking.steps[0]}>
                            {services.map((s) => (
                                <label key={s.code} className={`service-choice ${service === s.code ? 'is-selected' : ''}`}>
                                    <input type="radio" name="service" value={s.code} checked={service === s.code} onChange={() => setService(s.code)} />
                                    <span className="sc-name">{serviceName(s, lang)}</span>
                                    <span className="sc-price">{s.fromMdl ? `${t.common.from} ${fmtLei(s.fromMdl)}` : t.common.free}</span>
                                </label>
                            ))}
                        </div>
                        {svc?.perUnit && (
                            <div className="units">
                                <span id="units-label">{t.booking.units}</span>
                                <div className="stepper" role="group" aria-labelledby="units-label">
                                    <button type="button" onClick={() => setUnits((u) => Math.max(1, u - 1))} aria-label="−">
                                        −
                                    </button>
                                    <output aria-live="polite">{units}</output>
                                    <button type="button" onClick={() => setUnits((u) => Math.min(10, u + 1))} aria-label="+">
                                        +
                                    </button>
                                </div>
                            </div>
                        )}
                    </section>

                    <section className="form-step">
                        <h2>
                            <span className="step-n">2</span> {t.booking.steps[1]}
                        </h2>
                        <SlotPicker key={slotKey} value={when} onChange={setWhen} />
                    </section>

                    <section className="form-step">
                        <h2>
                            <span className="step-n">3</span> {t.booking.steps[2]}
                        </h2>
                        <CustomerFields value={customer} onChange={setCustomer} errors={errors} idPrefix="bk" />
                    </section>

                    {formError && (
                        <p className="form-error" role="alert">
                            {formError}
                        </p>
                    )}
                    <button type="submit" className="btn btn-primary btn-large btn-block-mobile" disabled={sending}>
                        {sending ? t.common.loading : t.booking.submit}
                    </button>
                </form>

                <aside className="summary" aria-label={t.booking.summary}>
                    <h2>{t.booking.summary}</h2>
                    <dl>
                        <div>
                            <dt>{t.booking.steps[0]}</dt>
                            <dd>
                                {svc ? serviceName(svc, lang) : '—'}
                                {svc?.perUnit && units > 1 ? ` × ${units}` : ''}
                            </dd>
                        </div>
                        <div>
                            <dt>{t.booking.when}</dt>
                            <dd>{when.day ? `${fmtDay(when.day, lang)}${when.slot ? `, ${when.slot}` : ''}` : '—'}</dd>
                        </div>
                        <div className="summary-total">
                            <dt>{t.booking.estimate}</dt>
                            <dd>{estimate ? `${t.common.from} ${fmtLei(estimate)} ${t.common.lei}` : t.common.free}</dd>
                        </div>
                    </dl>
                </aside>
            </div>
        </div>
    );
}
