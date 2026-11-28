import { useState } from 'react';
import { api } from '../api/client';
import Logo from '../components/Logo';

export default function LoginPage({ onLogin }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            const { user } = await api.login(email, password);
            onLogin(user);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="a-login">
            <form onSubmit={submit} className="a-login-card">
                <Logo />
                <h1>Panou de administrare</h1>
                <label className="a-field">
                    <span>Email</span>
                    <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </label>
                <label className="a-field">
                    <span>Parolă</span>
                    <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </label>
                {error && <p className="a-error">{error}</p>}
                <button className="a-btn a-btn-primary" disabled={busy}>
                    {busy ? 'Se verifică…' : 'Intră în cont'}
                </button>
            </form>
        </div>
    );
}
