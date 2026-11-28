import { useState } from 'react';
import { api } from '../api/client';
import { useLoad, Loading, dateTimeLabel, PhoneLink } from './shared';
import { useAdminUser } from './AdminApp';

export default function TeamPage() {
    const { user } = useAdminUser();
    return (
        <div className="a-page">
            <header className="a-head">
                <h1>Echipă</h1>
            </header>
            <div className="a-two">
                <Technicians />
                {user.role === 'admin' ? <Users me={user} /> : null}
                <PasswordCard />
            </div>
        </div>
    );
}

function Technicians() {
    const state = useLoad(() => api.admin.technicians(), []);
    const [f, setF] = useState({ fullName: '', phone: '' });
    const [err, setErr] = useState(null);

    async function add(e) {
        e.preventDefault();
        setErr(null);
        try {
            await api.admin.createTechnician({ fullName: f.fullName, phone: f.phone || undefined, active: true });
            setF({ fullName: '', phone: '' });
            state.reload();
        } catch (e2) {
            setErr(e2.data?.fields?.phone ? 'Telefonul nu e valid.' : e2.message);
        }
    }

    async function toggle(t) {
        await api.admin.updateTechnician(t.id, { fullName: t.full_name, phone: t.phone || undefined, active: !t.active });
        state.reload();
    }

    return (
        <section className="a-card">
            <h2>Tehnicieni</h2>
            <p className="a-muted a-small">Îi atribui lucrărilor din calendar.</p>
            {!state.data ? (
                <Loading state={state} />
            ) : (
                <ul className="a-plain">
                    {state.data.technicians.map((t) => (
                        <li key={t.id} className={t.active ? '' : 'is-muted'}>
                            <b>{t.full_name}</b> {t.phone && <PhoneLink phone={t.phone} />}{' '}
                            <button className="a-link-btn" onClick={() => toggle(t)}>
                                {t.active ? 'dezactivează' : 'activează'}
                            </button>
                            <button
                                className="a-link-btn"
                                onClick={async () => {
                                    if (!window.confirm(`Ștergi tehnicianul ${t.full_name}? Lucrările lui rămân, fără tehnician.`)) return;
                                    await api.admin.deleteTechnician(t.id);
                                    state.reload();
                                }}
                            >
                                șterge
                            </button>
                        </li>
                    ))}
                    {state.data.technicians.length === 0 && <li className="a-muted">Niciun tehnician încă.</li>}
                </ul>
            )}
            <form className="a-note-form" onSubmit={add}>
                <input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} placeholder="Nume" required aria-label="Nume" />
                <input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="Telefon" aria-label="Telefon" />
                <button className="a-btn a-btn-primary">Adaugă</button>
            </form>
            {err && <p className="a-error">{err}</p>}
        </section>
    );
}

function Users({ me }) {
    const state = useLoad(() => api.admin.users(), []);
    const [f, setF] = useState({ email: '', fullName: '', password: '', role: 'manager' });
    const [msg, setMsg] = useState(null);
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

    async function add(e) {
        e.preventDefault();
        setMsg(null);
        try {
            await api.admin.createUser(f);
            setF({ email: '', fullName: '', password: '', role: 'manager' });
            setMsg('Contul a fost creat. Trimite-i persoanei emailul și parola.');
            state.reload();
        } catch (e2) {
            setMsg(e2.data?.fields?.password ? 'Parola trebuie să aibă minim 10 caractere.' : e2.message);
        }
    }

    async function remove(u) {
        if (!window.confirm(`Ștergi contul lui ${u.full_name}? Nu va mai putea intra în panou.`)) return;
        await api.admin.deleteUser(u.id);
        state.reload();
    }

    return (
        <section className="a-card">
            <h2>Conturi în panou</h2>
            {!state.data ? (
                <Loading state={state} />
            ) : (
                <ul className="a-plain">
                    {state.data.users.map((u) => (
                        <li key={u.id}>
                            <b>{u.full_name}</b> · {u.email} · {u.role === 'admin' ? 'administrator' : 'manager'}
                            <div className="a-small a-muted">Ultima intrare: {dateTimeLabel(u.last_login_at)}</div>
                            {u.id !== me.id && (
                                <button className="a-link-btn" onClick={() => remove(u)}>
                                    șterge
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <form className="a-form-grid a-inset" onSubmit={add}>
                <label className="a-field">
                    <span>Nume</span>
                    <input value={f.fullName} onChange={set('fullName')} required />
                </label>
                <label className="a-field">
                    <span>Email</span>
                    <input type="email" value={f.email} onChange={set('email')} required />
                </label>
                <label className="a-field">
                    <span>Parolă (min. 10)</span>
                    <input type="password" autoComplete="new-password" value={f.password} onChange={set('password')} required minLength={10} />
                </label>
                <label className="a-field">
                    <span>Rol</span>
                    <select value={f.role} onChange={set('role')}>
                        <option value="manager">Manager</option>
                        <option value="admin">Administrator</option>
                    </select>
                </label>
                <div className="a-field a-field-end">
                    <button className="a-btn a-btn-primary">Creează contul</button>
                </div>
            </form>
            {msg && <p className="a-msg">{msg}</p>}
        </section>
    );
}

function PasswordCard() {
    const [f, setF] = useState({ current: '', next: '' });
    const [msg, setMsg] = useState(null);
    async function submit(e) {
        e.preventDefault();
        setMsg(null);
        try {
            await api.changePassword(f.current, f.next);
            setF({ current: '', next: '' });
            setMsg('Parola a fost schimbată. Celelalte dispozitive au fost deconectate.');
        } catch (e2) {
            setMsg(e2.data?.fields?.newPassword ? 'Parola nouă trebuie să aibă minim 10 caractere.' : e2.message);
        }
    }
    return (
        <section className="a-card">
            <h2>Parola mea</h2>
            <form onSubmit={submit}>
                <label className="a-field">
                    <span>Parola actuală</span>
                    <input type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required />
                </label>
                <label className="a-field">
                    <span>Parola nouă (min. 10)</span>
                    <input type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} required minLength={10} />
                </label>
                <button className="a-btn a-btn-primary">Schimbă parola</button>
            </form>
            {msg && <p className="a-msg">{msg}</p>}
        </section>
    );
}
