import { Link, useLocation } from 'react-router-dom';
import { useLang, fmtDay, fmtLei, useCompany } from '../i18n';

export default function ThanksPage() {
    const { t, p, lang } = useLang();
    const COMPANY = useCompany();
    const { state } = useLocation();

    return (
        <div className="page wrap thanks">
            <h1>{t.thanks.title}</h1>
            {state?.code && (
                <p className="thanks-code">
                    {state.kind === 'order' ? t.thanks.order : t.thanks.booking}
                    <b>{state.code}</b>
                </p>
            )}
            {state?.kind === 'order' && state.totalMdl ? (
                <p>
                    {t.cart.total}: <b>{fmtLei(state.totalMdl)} {t.common.lei}</b>
                </p>
            ) : null}
            {state?.kind === 'booking' && state.day && (
                <p>
                    {fmtDay(state.day, lang)}, {state.slot}
                </p>
            )}
            {state?.booking && (
                <p>
                    {t.thanks.installAt}: {fmtDay(state.booking.day, lang)}, {state.booking.slot}
                </p>
            )}
            <p className="muted">{t.thanks.next}</p>
            <p>
                <a href={`tel:${COMPANY.phone}`}>{COMPANY.phoneLabel}</a>
            </p>
            <Link to={p('/')} className="btn btn-primary">
                {t.thanks.home}
            </Link>
        </div>
    );
}
