// Câmpurile de contact comune (comandă și programare) + validarea lor.
import { useLang, isMdPhone } from '../i18n';

export const emptyCustomer = { fullName: '', phone: '', email: '', address: '', notes: '', website: '' };

export function validateCustomer(c, t) {
    const e = {};
    if (c.fullName.trim().length < 2) e.fullName = t.common.required;
    if (!isMdPhone(c.phone)) e.phone = t.common.invalidPhone;
    if (c.email && !/^\S+@\S+\.\S+$/.test(c.email)) e.email = t.common.invalidEmail;
    if (c.address.trim().length < 3) e.address = t.common.required;
    return e;
}

/** Erorile de la server (fields: { 'customer.phone': … }) traduse în câmpurile formularului. */
export function serverFieldErrors(err, t) {
    const f = err?.data?.fields;
    if (!f) return null;
    const e = {};
    for (const key of Object.keys(f)) {
        const name = key.replace(/^customer\./, '');
        e[name] = name === 'phone' ? t.common.invalidPhone : name === 'email' ? t.common.invalidEmail : t.common.required;
    }
    return e;
}

function Field({ id, label, error, children }) {
    return (
        <div className={`field ${error ? 'has-error' : ''}`}>
            <label htmlFor={id}>{label}</label>
            {children}
            {error && (
                <p className="field-error" id={`${id}-err`}>
                    {error}
                </p>
            )}
        </div>
    );
}

export default function CustomerFields({ value, onChange, errors = {}, idPrefix = 'c' }) {
    const { t } = useLang();
    const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
    const aria = (k) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': `${idPrefix}-${k}-err` } : {});
    return (
        <div className="form-grid">
            <Field id={`${idPrefix}-fullName`} label={t.booking.name} error={errors.fullName}>
                <input id={`${idPrefix}-fullName`} autoComplete="name" value={value.fullName} onChange={set('fullName')} {...aria('fullName')} />
            </Field>
            <Field id={`${idPrefix}-phone`} label={t.booking.phone} error={errors.phone}>
                <input id={`${idPrefix}-phone`} type="tel" inputMode="tel" autoComplete="tel" placeholder="0XX XXX XXX" value={value.phone} onChange={set('phone')} {...aria('phone')} />
            </Field>
            <Field id={`${idPrefix}-email`} label={t.booking.email} error={errors.email}>
                <input id={`${idPrefix}-email`} type="email" autoComplete="email" value={value.email} onChange={set('email')} {...aria('email')} />
            </Field>
            <Field id={`${idPrefix}-address`} label={t.booking.address} error={errors.address}>
                <input id={`${idPrefix}-address`} autoComplete="street-address" placeholder={t.booking.addressPh} value={value.address} onChange={set('address')} {...aria('address')} />
            </Field>
            <div className="field field-wide">
                <label htmlFor={`${idPrefix}-notes`}>{t.booking.notes}</label>
                <textarea id={`${idPrefix}-notes`} rows="3" placeholder={t.booking.notesPh} value={value.notes} onChange={set('notes')} />
            </div>
            {/* Capcană pentru roboți: ascunsă vizual și pentru cititoarele de ecran */}
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={value.website} onChange={set('website')} name="website" />
        </div>
    );
}

export function customerPayload(c) {
    return { fullName: c.fullName.trim(), phone: c.phone.trim(), email: c.email.trim() || undefined };
}
