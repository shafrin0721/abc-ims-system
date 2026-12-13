import { useState } from 'react';
import { api, session, fmtDate } from '../api';
import { useLoad, Modal, Err, useToast } from '../ui';

const ROLES = ['doctor', 'radiologist', 'finance', 'admin'];
function StaffForm({ initial, onSaved, onClose }) {
  const toast = useToast();
  const [f, setF] = useState({ name: initial?.name || '', address: initial?.address || '', role: initial?.role || 'doctor', username: '', password: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try {
      if (initial) await api.put('/staff/' + initial.id, { name: f.name, address: f.address, role: f.role });
      else { const body = { ...f }; if (!body.username) { delete body.username; delete body.password; } await api.post('/staff', body); }
      toast(initial ? 'Staff updated' : 'Staff created'); onSaved();
    } catch (x) { setErr(x.message); }
  };
  return (
    <Modal title={initial ? `Edit staff #${initial.id}` : 'Add staff member'} onClose={onClose}>
      <form onSubmit={submit}><Err msg={err} />
        <label>Full name<input value={f.name} onChange={set('name')} required /></label>
        <label>Address<input value={f.address} onChange={set('address')} required /></label>
        <label>Role<select value={f.role} onChange={set('role')}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
        {!initial && <><p className="muted small-p">Optional: give this person a system login.</p>
          <div className="row2"><label>Username<input value={f.username} onChange={set('username')} /></label>
            <label>Password <small>(6+ chars)</small><input type="password" value={f.password} onChange={set('password')} /></label></div></>}
        <div className="actions"><button type="button" className="ghost" onClick={onClose}>Cancel</button><button className="primary">Save</button></div>
      </form>
    </Modal>
  );
}

export default function Staff() {
  const me = session.get().user; const isAdmin = me.role === 'admin'; const toast = useToast();
  const [modal, setModal] = useState(null);
  const { data, error, reload } = useLoad(() => api.get('/staff'));
  const remove = async (s) => {
    if (!confirm(`Delete staff #${s.id} (${s.name})? Their login will be removed.`)) return;
    try { await api.del('/staff/' + s.id); toast('Staff deleted'); reload(); } catch (x) { toast(x.message, 'err'); }
  };
  return (
    <>
      <div className="head"><h1>Medical staff {data && <span className="pill">{data.length}</span>}</h1>
        {isAdmin && <button className="primary" onClick={() => setModal({})}>+ Add staff</button>}</div>
      <Err msg={error} />
      <div className="card flush"><table><thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Address</th><th>Login</th><th>Created</th>{isAdmin && <th />}</tr></thead>
        <tbody>{data?.map((s) => (
          <tr key={s.id}><td>#{s.id}</td><td><b>{s.name}</b></td><td><span className="badge blue">{s.role}</span></td><td>{s.address}</td><td>{s.username || <span className="muted">none</span>}</td><td>{fmtDate(s.createdAt)}</td>
            {isAdmin && <td className="r nowrap"><button className="small" onClick={() => setModal(s)}>Edit</button><button className="small danger" onClick={() => remove(s)}>Delete</button></td>}</tr>))}</tbody></table></div>
      {modal && <StaffForm initial={modal.id ? modal : null} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </>
  );
}
