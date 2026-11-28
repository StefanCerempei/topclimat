// Setările site-ului: datele firmei, textele RO/RU, serviciile cu prețuri, programul și prețul montajului.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { DICTS } from '../i18n';
import { useLoad, Loading, lei } from './shared';
import { useAdminServices } from './AdminApp';

const TABS = [
    ['firma', 'Firmă și contact'],
    ['texte', 'Textele site-ului'],
    ['servicii', 'Servicii și prețuri'],
    ['program', 'Program și montaj']
];

export default function SettingsPage() {
    const [params, setParams] = useSearchParams();
    const tab = params.get('tab') || 'firma';
    const state = useLoad(() => api.admin.settings(), []);

    return (
        <div className="a-page">
            <header className="a-head">
                <h1>Setări</h1>
                <p className="a-muted">Modificările apar pe site imediat după salvare.</p>
            </header>
            <div className="a-tabs a-tabs-big" role="tablist">
                {TABS.map(([k, v]) => (
                    <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'is-active' : ''} onClick={() => setParams({ tab: k })}>
                        {v}
                    </button>
                ))}
            </div>
            {!state.data ? (
                <Loading state={state} />
            ) : tab === 'firma' ? (
                <CompanyTab value={state.data.settings.company} onSaved={state.reload} />
            ) : tab === 'texte' ? (
                <ContentTab value={state.data.settings.content} onSaved={state.reload} />
            ) : tab === 'servicii' ? (
                <ServicesTab />
            ) : (
                <ScheduleTab schedule={state.data.settings.schedule} pricing={state.data.settings.pricing} envTeams={state.data.envTeams} onSaved={state.reload} />
            )}
        </div>
    );
}

/** Mesajul de după salvare: „Salvat” sau ce câmpuri sunt greșite. */
function useSaver() {
    const [msg, setMsg] = useState(null);
    const [busy, setBusy] = useState(false);
    async function run(fn, labels = {}) {
        setBusy(true);
        setMsg(null);
        try {
            await fn();
            setMsg({ ok: true, text: 'Salvat. Modificările sunt deja pe site.' });
            return true;
        } catch (err) {
            const f = err.data?.fields;
            setMsg({ ok: false, text: f ? `Verifică: ${Object.keys(f).map((k) => labels[k] || k).join(', ')}` : err.message });
            return false;
        } finally {
            setBusy(false);
        }
    }
    const view = msg && <p className={msg.ok ? 'a-ok' : 'a-error'}>{msg.text}</p>;
    return { run, busy, view };
}

// ---------- Firmă ----------

const COMPANY_FIELDS = [
    ['name', 'Numele firmei'],
    ['phone', 'Telefon (afișat pe tot site-ul)'],
    ['email', 'Email de contact'],
    ['notifyEmail', 'Emailuri pentru alerte (comenzi, programări) — separate prin virgulă'],
    ['addressRo', 'Adresă (română)'],
    ['addressRu', 'Адрес (русский)'],
    ['hoursRo', 'Program (română)'],
    ['hoursRu', 'Режим работы (русский)'],
    ['facebook', 'Facebook (link https://…)'],
    ['instagram', 'Instagram (link https://…)']
];

function CompanyTab({ value, onSaved }) {
    const [f, setF] = useState(value);
    const saver = useSaver();
    const labels = Object.fromEntries(COMPANY_FIELDS);
    return (
        <form
            className="a-card a-form-grid a-form-2"
            onSubmit={async (e) => {
                e.preventDefault();
                if (await saver.run(() => api.admin.saveSetting('company', f), labels)) onSaved();
            }}
        >
            {COMPANY_FIELDS.map(([k, label]) => (
                <label key={k} className={`a-field ${k === 'notifyEmail' ? 'a-span-all' : ''}`}>
                    <span>{label}</span>
                    <input value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
                </label>
            ))}
            <div className="a-span-all">
                <button className="a-btn a-btn-primary" disabled={saver.busy}>
                    Salvează datele firmei
                </button>
                {saver.view}
            </div>
        </form>
    );
}

// ---------- Texte ----------

const CONTENT_GROUPS = [
    {
        title: 'Pagina principală — începutul',
        fields: [
            ['home.title', 'Titlul mare', true],
            ['home.lead', 'Textul de sub titlu', true],
            ['home.heatNote', 'Nota cu punct galben'],
            ['home.finderTitle', 'Calculator: titlu'],
            ['home.finderHint', 'Calculator: explicație']
        ]
    },
    {
        title: 'Pagina principală — garanții (banda închisă la culoare)',
        fields: [0, 1, 2].flatMap((i) => [
            [`home.trust.${i}.0`, `Garanția ${i + 1}: titlu`],
            [`home.trust.${i}.1`, `Garanția ${i + 1}: text`]
        ])
    },
    {
        title: 'Pagina principală — secțiuni',
        fields: [
            ['home.featuredTitle', 'Titlu produse recomandate'],
            ['home.servicesTitle', 'Titlu servicii'],
            ['home.servicesLead', 'Text servicii', true],
            ['home.howTitle', 'Titlu „Cum decurge montajul”'],
            ...[0, 1, 2, 3].flatMap((i) => [
                [`home.how.${i}.0`, `Pasul ${i + 1}: titlu`],
                [`home.how.${i}.1`, `Pasul ${i + 1}: text`, true]
            ]),
            ['home.ctaTitle', 'Banda de jos: titlu'],
            ['home.ctaText', 'Banda de jos: text', true],
            ['home.ctaBook', 'Banda de jos: butonul']
        ]
    },
    {
        title: 'Alte pagini',
        fields: [
            ['services.lead', 'Servicii: text sub titlu', true],
            ['booking.title', 'Programare: titlu'],
            ['booking.lead', 'Programare: text sub titlu', true],
            ['product.installationNote', 'Produs: ce include montajul'],
            ['product.delivery', 'Produs: livrare'],
            ['product.payOnDelivery', 'Produs: plata'],
            ['cart.payNote', 'Coș: nota despre plată', true],
            ['thanks.next', 'Mulțumim: ce urmează', true],
            ['contact.lead', 'Contact: text sub titlu', true],
            ['footer.about', 'Subsol: despre firmă', true]
        ]
    }
];

const getPath = (obj, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

function ContentTab({ value, onSaved }) {
    // Câmpurile pornesc cu textul actual (editat sau implicit); salvăm doar ce diferă de implicit
    const initial = () => {
        const v = { ro: {}, ru: {} };
        for (const g of CONTENT_GROUPS)
            for (const [k] of g.fields) for (const lang of ['ro', 'ru']) v[lang][k] = value[lang]?.[k] ?? getPath(DICTS[lang], k) ?? '';
        return v;
    };
    const [f, setF] = useState(initial);
    const saver = useSaver();

    async function save(e) {
        e.preventDefault();
        const out = { ro: {}, ru: {} };
        for (const lang of ['ro', 'ru'])
            for (const [k, v] of Object.entries(f[lang])) if (v.trim() && v !== getPath(DICTS[lang], k)) out[lang][k] = v;
        if (await saver.run(() => api.admin.saveSetting('content', out))) onSaved();
    }

    const reset = (k) => setF({ ro: { ...f.ro, [k]: getPath(DICTS.ro, k) }, ru: { ...f.ru, [k]: getPath(DICTS.ru, k) } });

    return (
        <form onSubmit={save}>
            {CONTENT_GROUPS.map((g) => (
                <section key={g.title} className="a-card">
                    <h2>{g.title}</h2>
                    <div className="a-content-head">
                        <span />
                        <span>Română</span>
                        <span>Русский</span>
                    </div>
                    {g.fields.map(([k, label, long]) => {
                        const changed = f.ro[k] !== getPath(DICTS.ro, k) || f.ru[k] !== getPath(DICTS.ru, k);
                        return (
                            <div key={k} className="a-content-row">
                                <div className="a-content-label">
                                    {label}
                                    {changed && (
                                        <button type="button" className="a-link-btn" onClick={() => reset(k)}>
                                            textul inițial
                                        </button>
                                    )}
                                </div>
                                {['ro', 'ru'].map((lang) =>
                                    long ? (
                                        <textarea key={lang} rows="3" value={f[lang][k]} onChange={(e) => setF({ ...f, [lang]: { ...f[lang], [k]: e.target.value } })} aria-label={`${label} (${lang})`} />
                                    ) : (
                                        <input key={lang} value={f[lang][k]} onChange={(e) => setF({ ...f, [lang]: { ...f[lang], [k]: e.target.value } })} aria-label={`${label} (${lang})`} />
                                    )
                                )}
                            </div>
                        );
                    })}
                </section>
            ))}
            <div className="a-sticky-save">
                <button className="a-btn a-btn-primary" disabled={saver.busy}>
                    Salvează textele
                </button>
                {saver.view}
            </div>
        </form>
    );
}

// ---------- Servicii ----------

const EMPTY_SERVICE = { nameRo: '', nameRu: '', descRo: '', descRu: '', fromMdl: 0, perUnit: false, active: true, sort: 100 };

function ServicesTab() {
    const state = useLoad(() => api.admin.services(), []);
    const { reload: reloadNames } = useAdminServices();
    const [adding, setAdding] = useState(false);
    if (!state.data) return <Loading state={state} />;
    const refresh = () => {
        state.reload();
        reloadNames();
    };
    return (
        <>
            <p className="a-muted">Prețurile sunt „de la” și se afișează pe site la Servicii și la Programare. Un serviciu ascuns nu mai poate fi programat online.</p>
            {state.data.services.map((s) => (
                <ServiceRow key={s.id} service={s} onSaved={refresh} />
            ))}
            {adding ? (
                <ServiceRow
                    service={EMPTY_SERVICE}
                    isNew
                    onSaved={() => {
                        setAdding(false);
                        refresh();
                    }}
                    onCancel={() => setAdding(false)}
                />
            ) : (
                <button className="a-btn a-btn-primary" onClick={() => setAdding(true)}>
                    Adaugă serviciu
                </button>
            )}
        </>
    );
}

function ServiceRow({ service, isNew, onSaved, onCancel }) {
    const [f, setF] = useState(service);
    const saver = useSaver();
    const set = (k, cast) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : cast ? cast(e.target.value) : e.target.value });

    async function save(e) {
        e.preventDefault();
        const body = { nameRo: f.nameRo, nameRu: f.nameRu, descRo: f.descRo, descRu: f.descRu, fromMdl: Number(f.fromMdl) || 0, perUnit: f.perUnit, active: f.active, sort: Number(f.sort) || 0 };
        const ok = await saver.run(() => (isNew ? api.admin.createService(body) : api.admin.updateService(service.id, body)), {
            nameRo: 'nume RO',
            nameRu: 'nume RU'
        });
        if (ok) onSaved();
    }

    async function remove() {
        if (!window.confirm(`Ștergi serviciul „${service.nameRo}”?`)) return;
        try {
            await api.admin.deleteService(service.id);
            onSaved();
        } catch (err) {
            window.alert(err.message);
        }
    }

    return (
        <form className={`a-card a-form-grid ${f.active ? '' : 'is-muted'}`} onSubmit={save}>
            <label className="a-field a-span-2">
                <span>Nume (română)</span>
                <input value={f.nameRo} onChange={set('nameRo')} required />
            </label>
            <label className="a-field a-span-2">
                <span>Название (русский)</span>
                <input value={f.nameRu} onChange={set('nameRu')} required />
            </label>
            <label className="a-field a-span-2">
                <span>Descriere (română)</span>
                <textarea rows="2" value={f.descRo} onChange={set('descRo')} />
            </label>
            <label className="a-field a-span-2">
                <span>Описание (русский)</span>
                <textarea rows="2" value={f.descRu} onChange={set('descRu')} />
            </label>
            <label className="a-field">
                <span>Preț de la (lei, 0 = gratuit)</span>
                <input type="number" min="0" value={f.fromMdl} onChange={set('fromMdl')} />
            </label>
            <label className="a-field">
                <span>Ordine în listă</span>
                <input type="number" value={f.sort} onChange={set('sort')} />
            </label>
            <div className="a-checks a-span-2 a-checks-inline">
                <label>
                    <input type="checkbox" checked={f.perUnit} onChange={set('perUnit')} /> Preț per aparat
                </label>
                <label>
                    <input type="checkbox" checked={f.active} onChange={set('active')} /> Vizibil pe site
                </label>
            </div>
            <div className="a-row a-span-all">
                <button className="a-btn a-btn-primary" disabled={saver.busy}>
                    {isNew ? 'Adaugă serviciul' : 'Salvează'}
                </button>
                {isNew ? (
                    <button type="button" className="a-btn" onClick={onCancel}>
                        Renunță
                    </button>
                ) : (
                    service.code !== 'installation' && (
                        <button type="button" className="a-btn a-btn-danger" onClick={remove}>
                            Șterge
                        </button>
                    )
                )}
                {!isNew && <span className="a-muted a-small">cod: {service.code}</span>}
            </div>
            {saver.view && <div className="a-span-all">{saver.view}</div>}
        </form>
    );
}

// ---------- Program și montaj ----------

const WEEKDAYS = [
    [1, 'Luni'],
    [2, 'Marți'],
    [3, 'Miercuri'],
    [4, 'Joi'],
    [5, 'Vineri'],
    [6, 'Sâmbătă'],
    [0, 'Duminică']
];

const parseTimes = (text) =>
    text
        .split(/[,\s;]+/)
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => (/^\d{1,2}$/.test(x) ? `${x.padStart(2, '0')}:00` : /^\d:\d{2}$/.test(x) ? `0${x}` : x));

function ScheduleTab({ schedule, pricing, envTeams, onSaved }) {
    const [days, setDays] = useState(() => Object.fromEntries(WEEKDAYS.map(([d]) => [d, (schedule.days[d] || []).join(', ')])));
    const [s, setS] = useState({ slotHours: schedule.slotHours, teams: schedule.teams ?? '', minDaysAhead: schedule.minDaysAhead, maxDaysAhead: schedule.maxDaysAhead });
    const [p, setP] = useState(pricing);
    const schedSaver = useSaver();
    const priceSaver = useSaver();

    useEffect(() => setP(pricing), [pricing]);

    async function saveSchedule(e) {
        e.preventDefault();
        const value = {
            days: Object.fromEntries(Object.entries(days).map(([d, txt]) => [d, parseTimes(txt)])),
            slotHours: Number(s.slotHours),
            teams: s.teams === '' ? null : Number(s.teams),
            minDaysAhead: Number(s.minDaysAhead),
            maxDaysAhead: Number(s.maxDaysAhead)
        };
        if (await schedSaver.run(() => api.admin.saveSetting('schedule', value), { days: 'orele (format 08:00)' })) onSaved();
    }

    async function savePricing(e) {
        e.preventDefault();
        const value = { installSmall: Number(p.installSmall), installLarge: Number(p.installLarge), largeFromBtu: Number(p.largeFromBtu), freeDelivery: p.freeDelivery };
        if (await priceSaver.run(() => api.admin.saveSetting('pricing', value))) onSaved();
    }

    return (
        <div className="a-two">
            <form className="a-card" onSubmit={saveSchedule}>
                <h2>Orele pentru programări online</h2>
                <p className="a-muted a-small">Ora de început a fiecărei ferestre, separate prin virgulă (ex. 08:00, 10:00, 12:00). Lasă gol pentru zi liberă.</p>
                {WEEKDAYS.map(([d, label]) => (
                    <label key={d} className="a-field a-field-row">
                        <span>{label}</span>
                        <input value={days[d]} onChange={(e) => setDays({ ...days, [d]: e.target.value })} placeholder="liber" />
                    </label>
                ))}
                <div className="a-form-grid a-form-2">
                    <label className="a-field">
                        <span>Durata unei ferestre (ore)</span>
                        <input type="number" min="0.5" max="12" step="0.5" value={s.slotHours} onChange={(e) => setS({ ...s, slotHours: e.target.value })} />
                    </label>
                    <label className="a-field">
                        <span>Echipe în paralel (gol = {envTeams})</span>
                        <input type="number" min="1" max="50" value={s.teams} onChange={(e) => setS({ ...s, teams: e.target.value })} />
                    </label>
                    <label className="a-field">
                        <span>Programări de peste câte zile (0 = azi)</span>
                        <input type="number" min="0" max="30" value={s.minDaysAhead} onChange={(e) => setS({ ...s, minDaysAhead: e.target.value })} />
                    </label>
                    <label className="a-field">
                        <span>Cel mult câte zile înainte</span>
                        <input type="number" min="1" max="365" value={s.maxDaysAhead} onChange={(e) => setS({ ...s, maxDaysAhead: e.target.value })} />
                    </label>
                </div>
                <button className="a-btn a-btn-primary" disabled={schedSaver.busy}>
                    Salvează programul
                </button>
                {schedSaver.view}
            </form>

            <form className="a-card" onSubmit={savePricing}>
                <h2>Montaj la comanda unui aparat</h2>
                <p className="a-muted a-small">Se adaugă automat în coș când clientul bifează „Vreau și montaj”.</p>
                <label className="a-field">
                    <span>Montaj standard (lei)</span>
                    <input type="number" min="0" value={p.installSmall} onChange={(e) => setP({ ...p, installSmall: e.target.value })} />
                </label>
                <label className="a-field">
                    <span>Montaj aparate mari (lei)</span>
                    <input type="number" min="0" value={p.installLarge} onChange={(e) => setP({ ...p, installLarge: e.target.value })} />
                </label>
                <label className="a-field">
                    <span>„Aparat mare” începând de la (BTU)</span>
                    <select value={p.largeFromBtu} onChange={(e) => setP({ ...p, largeFromBtu: e.target.value })}>
                        {[12000, 18000, 24000, 36000].map((b) => (
                            <option key={b} value={b}>
                                {b}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="a-checks">
                    <span>
                        <input type="checkbox" checked={p.freeDelivery} onChange={(e) => setP({ ...p, freeDelivery: e.target.checked })} /> Afișează „Livrare gratuită în Chișinău” pe produse
                    </span>
                </label>
                <p className="a-small a-muted">
                    Exemplu: un aparat de 9 000 BTU cu montaj = preț + {lei(Number(p.installSmall) || 0)}.
                </p>
                <button className="a-btn a-btn-primary" disabled={priceSaver.busy}>
                    Salvează prețurile
                </button>
                {priceSaver.view}
            </form>
        </div>
    );
}
