// Ajutoare comune pentru panoul de administrare.
import { useCallback, useEffect, useState } from 'react';

export const SERVICE_NAMES = {
    installation: 'Montaj',
    maintenance: 'Mentenanță',
    repair: 'Reparație',
    refill: 'Încărcare freon',
    dismantling: 'Demontare',
    survey: 'Evaluare'
};

export const ORDER_STATUS = {
    new: 'Nouă',
    confirmed: 'Confirmată',
    delivered: 'Livrată',
    completed: 'Finalizată',
    cancelled: 'Anulată'
};

export const BOOKING_STATUS = {
    new: 'Nouă',
    confirmed: 'Confirmată',
    in_progress: 'În lucru',
    done: 'Efectuată',
    cancelled: 'Anulată'
};

export const STAGES = { lead: 'Potențial', client: 'Client', vip: 'VIP', lost: 'Pierdut' };

export const ACTIVITY_KIND = {
    note: 'Notă',
    call: 'Apel',
    message: 'Mesaj de pe site',
    order: 'Comandă',
    booking: 'Programare',
    status: 'Actualizare'
};

export const lei = (n) => (n == null ? '—' : `${new Intl.NumberFormat('ro-MD').format(n).replace(/\./g, ' ')} lei`);

export const phoneLabel = (p) => {
    const m = /^\+373(\d{2})(\d{3})(\d{3})$/.exec(p || '');
    return m ? `0${m[1]} ${m[2]} ${m[3]}` : p;
};

export const dayLabel = (day, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
    day ? new Date(`${day.slice(0, 10)}T12:00:00Z`).toLocaleDateString('ro-RO', { ...opts, timeZone: 'UTC' }) : '—';

export const dateTimeLabel = (s) => {
    if (!s) return '—';
    const d = new Date(s.replace(' ', 'T'));
    return d.toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Chisinau' }).format(new Date());

export const addDays = (day, n) => {
    const d = new Date(`${day}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
};

/** Încarcă date de la API; întoarce { data, error, loading, reload }. */
export function useLoad(fn, deps = []) {
    const [state, setState] = useState({ data: null, error: null, loading: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const load = useCallback(fn, deps);
    const reload = useCallback(() => {
        setState((s) => ({ ...s, loading: true }));
        return load()
            .then((data) => setState({ data, error: null, loading: false }))
            .catch((error) => setState({ data: null, error, loading: false }));
    }, [load]);
    useEffect(() => {
        reload();
    }, [reload]);
    return { ...state, reload };
}

export function Status({ value, map }) {
    return <span className={`status status-${value}`}>{map[value] || value}</span>;
}

export function Loading({ state }) {
    if (state.error) return <p className="a-error">{state.error.message}</p>;
    return <p className="a-muted">Se încarcă…</p>;
}

export function PhoneLink({ phone }) {
    return (
        <a href={`tel:${phone}`} className="a-phone">
            {phoneLabel(phone)}
        </a>
    );
}
