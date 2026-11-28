import { useState } from 'react';
import { api } from '../api/client';
import { useLang, isMdPhone, useCompany } from '../i18n';

export default function ContactPage() {
    const { t, lang } = useLang();
    const COMPANY = useCompany();
    const [form, setForm] = useState({ fullName: '', phone: '', message: '', website: '' });
    const [errors, setErrors] = useState({});
    const [state, setState] = useState('idle'); // idle | sending | sent | error

    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

    async function submit(e) {
        e.preventDefault();
        const errs = {};
        if (form.fullName.trim().length < 2) errs.fullName = t.common.required;
        if (!isMdPhone(form.phone)) errs.phone = t.common.invalidPhone;
        if (form.message.trim().length < 2) errs.message = t.common.required;
        setErrors(errs);
        if (Object.keys(errs).length) return;
        setState('sending');
        try {
            await api.contact({ ...form, website: form.website || undefined, lang });
            setState('sent');
        } catch {
            setState('error');
        }
    }

    return (
        <div className="page">
            <div className="wrap contact-layout">
                <div>
                    <h1>{t.contact.title}</h1>
                    <p className="section-lead">{t.contact.lead}</p>
                    <dl className="contact-list">
                        <div>
                            <dt>{t.contact.phone}</dt>
                            <dd>
                                <a href={`tel:${COMPANY.phone}`} className="contact-big">
                                    {COMPANY.phoneLabel}
                                </a>
                            </dd>
                        </div>
                        <div>
                            <dt>{t.contact.email}</dt>
                            <dd>
                                <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
                            </dd>
                        </div>
                        <div>
                            <dt>{t.contact.hoursLabel}</dt>
                            <dd>{t.hours}</dd>
                        </div>
                        <div>
                            <dt>{t.contact.address}</dt>
                            <dd>{t.contact.city}</dd>
                        </div>
                    </dl>
                </div>

                <form className="contact-form" onSubmit={submit} noValidate>
                    <h2>{t.contact.formTitle}</h2>
                    {state === 'sent' ? (
                        <p className="form-ok" role="status">
                            {t.contact.sent}
                        </p>
                    ) : (
                        <>
                            <div className={`field ${errors.fullName ? 'has-error' : ''}`}>
                                <label htmlFor="ct-name">{t.booking.name}</label>
                                <input id="ct-name" autoComplete="name" value={form.fullName} onChange={set('fullName')} aria-invalid={!!errors.fullName} />
                                {errors.fullName && <p className="field-error">{errors.fullName}</p>}
                            </div>
                            <div className={`field ${errors.phone ? 'has-error' : ''}`}>
                                <label htmlFor="ct-phone">{t.booking.phone}</label>
                                <input id="ct-phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} aria-invalid={!!errors.phone} />
                                {errors.phone && <p className="field-error">{errors.phone}</p>}
                            </div>
                            <div className={`field ${errors.message ? 'has-error' : ''}`}>
                                <label htmlFor="ct-msg">{t.contact.message}</label>
                                <textarea id="ct-msg" rows="5" value={form.message} onChange={set('message')} aria-invalid={!!errors.message} />
                                {errors.message && <p className="field-error">{errors.message}</p>}
                            </div>
                            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set('website')} name="website" />
                            {state === 'error' && (
                                <p className="form-error" role="alert">
                                    {t.common.error}
                                </p>
                            )}
                            <button type="submit" className="btn btn-primary" disabled={state === 'sending'}>
                                {state === 'sending' ? t.common.loading : t.contact.send}
                            </button>
                        </>
                    )}
                </form>
            </div>
        </div>
    );
}
