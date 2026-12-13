import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { api, session } from '../api';
import { Err } from '../ui';

const DEMO = [['admin', 'admin123'], ['doctor', 'doctor123'], ['radiologist', 'radio123'], ['finance', 'finance123']];
export default function Login() {
  const nav = useNavigate();
  const [u, setU] = useState(''); const [p, setP] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (session.get()) return <Navigate to="/" replace />;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { session.set(await api.post('/auth/login', { username: u, password: p })); nav('/'); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="login-wrap">
      <form className="card login" onSubmit={submit}>
        <div className="brand big"><span className="logo">✚</span><div><b>ABC Healthcare Group</b><small>Image Management System</small></div></div>
        <h1>Sign in</h1>
        <Err msg={err} />
        <label>Username<input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" placeholder="Enter username" autoFocus required /></label>
        <label>Password<input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" placeholder="Enter password" required /></label>
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="demo"><small>Demo accounts</small>
          <div>{DEMO.map(([a, b]) => <button type="button" key={a} className="chip" onClick={() => { setU(a); setP(b); }}>{a}</button>)}</div>
        </div>
      </form>
    </div>
  );
}
