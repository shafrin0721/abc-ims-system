import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, session, money } from '../api';
import { useLoad, Modal, Err, useToast, Empty } from '../ui';

export function PatientForm({ initial, onSaved, onClose }) {
  const toast = useToast();
  const [f, setF] = useState({ name: initial?.name || '', address: initial?.address || '', conditions: (initial?.conditions || []).join(', ') });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const saved = initial ? await api.put('/patients/' + initial.id, f) : await api.post('/patients', f);
      toast(initial ? 'Patient updated' : `Patient #${saved.id} created`); onSaved(saved);
    } catch (x) { setErr(x.message); }
  };
  return (
    <Modal title={initial ? `Edit patient #${initial.id}` : 'Add patient'} onClose={onClose}>
      <form onSubmit={submit}>
        <Err msg={err} />
        <label>Full name<input value={f.name} onChange={set('name')} required /></label>
        <label>Address<input value={f.address} onChange={set('address')} required /></label>
        <label>Conditions <small>(comma separated)</small><input value={f.conditions} onChange={set('conditions')} placeholder="e.g. Persistent cough, Smoker" /></label>
        <div className="actions"><button type="button" className="ghost" onClick={onClose}>Cancel</button><button className="primary">Save</button></div>
      </form>
    </Modal>
  );
}

export default function Patients() {
  const role = session.get().user.role; const toast = useToast();
  const canEdit = ['admin', 'doctor'].includes(role);
  const [q, setQ] = useState(''); const [modal, setModal] = useState(null);
  const { data, error, reload } = useLoad(() => api.get('/patients?q=' + encodeURIComponent(q)), [q]);
  const remove = async (p) => {
    if (!confirm(`Delete patient #${p.id} (${p.name})? This cannot be undone.`)) return;
    try { await api.del('/patients/' + p.id); toast('Patient deleted'); reload(); } catch (x) { toast(x.message, 'err'); }
  };
  return (
    <>
      <div className="head"><h1>Patients {data && <span className="pill">{data.count} total</span>}</h1>
        {canEdit && <button className="primary" onClick={() => setModal({})}>+ Add patient</button>}</div>
      <input className="search" placeholder="Search by ID, name or condition…" value={q} onChange={(e) => setQ(e.target.value)} />
      <Err msg={error} />
      <div className="card flush">
        {data && data.patients.length === 0 ? <Empty>No patients found.</Empty> :
          <table><thead><tr><th>ID</th><th>Name</th><th>Address</th><th>Conditions</th><th>Diagnosis</th><th className="r">Total cost</th><th /></tr></thead>
            <tbody>{data?.patients.map((p) => (
              <tr key={p.id}>
                <td><Link to={`/patients/${p.id}`}>#{p.id}</Link></td><td><b>{p.name}</b></td><td>{p.address}</td>
                <td>{p.conditions.map((c) => <span key={c} className="badge gray">{c}</span>)}</td>
                <td>{p.diagnosis || <span className="muted">Pending</span>}</td><td className="r">{money(p.totalCost)}</td>
                <td className="r nowrap">
                  <Link className="btn small" to={`/patients/${p.id}`}>Open</Link>
                  {canEdit && <button className="small" onClick={() => setModal(p)}>Edit</button>}
                  {role === 'admin' && <button className="small danger" onClick={() => remove(p)}>Delete</button>}
                </td>
              </tr>))}</tbody></table>}
      </div>
      {modal && <PatientForm initial={modal.id ? modal : null} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </>
  );
}
