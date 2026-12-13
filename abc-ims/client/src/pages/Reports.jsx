import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, session, fmtDate } from '../api';
import { useLoad, Modal, Err, useToast, Status, Empty, AuthImage } from '../ui';

export function ReportForm({ initial, patients, presetPatient, onClose, onSaved }) {
  const toast = useToast();
  const [patientId, setPatientId] = useState(initial?.patientId || presetPatient || patients[0]?.id || '');
  const [imageId, setImageId] = useState(initial?.imageId || '');
  const [findings, setFindings] = useState(initial?.findings || ''); const [diagnosis, setDiagnosis] = useState(initial?.diagnosis || '');
  const [err, setErr] = useState('');
  const imgs = useLoad(() => patientId ? api.get('/images?patientId=' + patientId) : Promise.resolve([]), [patientId]);
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try {
      if (initial) await api.put('/reports/' + initial.id, { findings, diagnosis });
      else await api.post('/reports', { patientId, imageId: imageId || undefined, findings, diagnosis });
      toast(initial ? 'Draft updated' : 'Draft report created'); onSaved();
    } catch (x) { setErr(x.message); }
  };
  return (
    <Modal title={initial ? `Edit draft report #${initial.id}` : 'New diagnostic report'} onClose={onClose} wide>
      <form onSubmit={submit}><Err msg={err} />
        {!initial && <div className="row2">
          <label>Patient<select value={patientId} onChange={(e) => { setPatientId(e.target.value); setImageId(''); }} disabled={!!presetPatient}>{patients.map((p) => <option key={p.id} value={p.id}>#{p.id} – {p.name}</option>)}</select></label>
          <label>Related image<select value={imageId} onChange={(e) => setImageId(e.target.value)}><option value="">None</option>{imgs.data?.map((i) => <option key={i.id} value={i.id}>#{i.id} {i.modality} / {i.disease}</option>)}</select></label>
        </div>}
        {imageId && <AuthImage id={imageId} alt="Selected" className="preview" />}
        <label>Findings<textarea rows="4" value={findings} onChange={(e) => setFindings(e.target.value)} required placeholder="Describe what the image shows…" /></label>
        <label>Diagnosis<input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} required placeholder="e.g. Early-stage lung cancer" /></label>
        <div className="actions"><button type="button" className="ghost" onClick={onClose}>Cancel</button><button className="primary">Save draft</button></div>
      </form>
    </Modal>
  );
}

export function ReportTable({ rows, reload, showPatient = true, patients }) {
  const role = session.get().user.role; const toast = useToast(); const [edit, setEdit] = useState(null);
  const canWrite = ['admin', 'doctor', 'radiologist'].includes(role); const canConfirm = ['doctor', 'radiologist'].includes(role);
  const confirmIt = async (r) => {
    if (!confirm(`Confirm report #${r.id}? It becomes immutable and updates the patient's diagnosis.`)) return;
    try { await api.post(`/reports/${r.id}/confirm`); toast('Report confirmed – charge posted'); reload(); } catch (x) { toast(x.message, 'err'); }
  };
  const remove = async (r) => { if (!confirm(`Delete draft #${r.id}?`)) return; try { await api.del('/reports/' + r.id); toast('Draft deleted'); reload(); } catch (x) { toast(x.message, 'err'); } };
  if (!rows.length) return <Empty>No reports yet.</Empty>;
  return (
    <>
      <table><thead><tr><th>ID</th>{showPatient && <th>Patient</th>}<th>Diagnosis</th><th>Findings</th><th>Status</th><th>Created</th><th /></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td>#{r.id}</td>{showPatient && <td><Link to={`/patients/${r.patientId}`}>#{r.patientId}</Link></td>}
            <td><b>{r.diagnosis}</b></td><td className="clip">{r.findings}</td>
            <td><Status s={r.status} />{r.confirmedBy && <small className="block">by {r.confirmedBy}</small>}</td><td>{fmtDate(r.createdAt)}</td>
            <td className="r nowrap">{r.status === 'DRAFT' && <>
              {canWrite && <button className="small" onClick={() => setEdit(r)}>Edit</button>}
              {canConfirm && <button className="small primary" onClick={() => confirmIt(r)}>Confirm</button>}
              {canWrite && <button className="small danger" onClick={() => remove(r)}>Delete</button>}</>}</td></tr>))}</tbody></table>
      {edit && <ReportForm initial={edit} patients={patients || []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </>
  );
}

export default function Reports() {
  const [status, setStatus] = useState(''); const [modal, setModal] = useState(false);
  const pats = useLoad(() => api.get('/patients'));
  const { data, error, reload } = useLoad(() => api.get('/reports' + (status ? '?status=' + status : '')), [status]);
  return (
    <>
      <div className="head"><h1>Diagnostic reports</h1><button className="primary" onClick={() => setModal(true)} disabled={!pats.data?.patients.length}>+ New report</button></div>
      <div className="filters"><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option>DRAFT</option><option>CONFIRMED</option></select></div>
      <Err msg={error} />
      <div className="card flush">{data && <ReportTable rows={data} reload={reload} patients={pats.data?.patients} />}</div>
      {modal && pats.data && <ReportForm patients={pats.data.patients} onClose={() => setModal(false)} onSaved={() => { setModal(false); reload(); }} />}
    </>
  );
}
