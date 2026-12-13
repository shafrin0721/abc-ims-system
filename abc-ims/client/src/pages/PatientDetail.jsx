import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, session, money, fmtDate } from '../api';
import { useLoad, Err, AuthImage, Status, Empty } from '../ui';
import { PatientForm } from './Patients';
import { UploadModal, ImageViewer } from './Images';
import { ReportForm, ReportTable } from './Reports';

export default function PatientDetail() {
  const { id } = useParams(); const role = session.get().user.role;
  const clinical = ['admin', 'doctor', 'radiologist'].includes(role);
  const [modal, setModal] = useState(null); const [view, setView] = useState(null);
  const { data, error, reload } = useLoad(() => api.get('/history/' + id), [id]);
  const meta = useLoad(() => api.get('/images/meta'));
  if (error) return <><Link to="/patients">← Patients</Link><Err msg={error} /></>;
  if (!data) return <p>Loading…</p>;
  const { patient: p, events, images, generatedAt } = data;
  const reports = events.filter((e) => e.kind === 'report');
  const done = () => { setModal(null); reload(); };
  return (
    <>
      <div className="head noprint"><Link to="/patients">← Patients</Link>
        <div className="btns">
          {['admin', 'doctor'].includes(role) && <button onClick={() => setModal('edit')}>Edit</button>}
          {clinical && <button onClick={() => setModal('upload')}>Upload image</button>}
          {clinical && <button onClick={() => setModal('report')}>New report</button>}
          <button className="primary" onClick={() => window.print()}>Print history</button></div></div>
      <div className="card">
        <div className="head"><h1>{p.name} <span className="pill">#{p.id}</span></h1><div className="bigcost"><small>Total cost</small><b>{money(p.totalCost)}</b></div></div>
        <dl className="dl"><dt>Address</dt><dd>{p.address}</dd>
          <dt>Conditions</dt><dd>{p.conditions.length ? p.conditions.map((c) => <span key={c} className="badge gray">{c}</span>) : '—'}</dd>
          <dt>Diagnosis</dt><dd>{p.diagnosis || <span className="muted">Pending confirmed report</span>}</dd></dl>
      </div>
      <section className="card"><h3>Images ({images.length})</h3>
        {images.length === 0 ? <Empty>No images uploaded.</Empty> :
          <div className="gallery small">{images.map((i) => (
            <figure key={i.id} className="tile"><AuthImage id={i.id} alt={i.originalName} className="thumb" onClick={() => setView(i)} />
              <figcaption><span className="badge blue">{i.modality}</span> <span className="badge gray">{i.disease}</span><small>{fmtDate(i.uploadedAt)}</small></figcaption></figure>))}</div>}
      </section>
      <section className="card flush"><h3 className="pad">Reports ({reports.length})</h3>
        <ReportTable rows={reports.slice().reverse()} reload={reload} showPatient={false} patients={[p]} /></section>
      <section className="card flush"><h3 className="pad">Patient history <small className="muted">(oldest → newest)</small></h3>
        {events.length === 0 ? <Empty>No history yet.</Empty> :
          <table><thead><tr><th>Date</th><th>Event</th><th>Detail</th><th>Staff</th><th className="r">Cost</th></tr></thead>
            <tbody>{events.map((e) => e.kind === 'task'
              ? <tr key={'t' + e.id}><td>{fmtDate(e.at)}</td><td>{e.type}</td><td>{e.note}</td><td>{e.staffName}</td><td className="r">{money(e.cost)}</td></tr>
              : <tr key={'r' + e.id}><td>{fmtDate(e.at)}</td><td>Report #{e.id} <Status s={e.status} /></td><td>{e.diagnosis}</td><td>{e.author}</td><td className="r">—</td></tr>)}</tbody>
            <tfoot><tr><td colSpan="4"><b>Total cost</b></td><td className="r"><b>{money(p.totalCost)}</b></td></tr></tfoot></table>}
      </section>
      <p className="muted small-p">Generated {fmtDate(generatedAt)} · ABC Healthcare Group IMS · Confidential patient record</p>
      {modal === 'edit' && <PatientForm initial={p} onClose={() => setModal(null)} onSaved={done} />}
      {modal === 'upload' && meta.data && <UploadModal patients={[p]} presetPatient={p.id} meta={meta.data} onClose={() => setModal(null)} onDone={done} />}
      {modal === 'report' && <ReportForm patients={[p]} presetPatient={p.id} onClose={() => setModal(null)} onSaved={done} />}
      {view && <ImageViewer img={view} onClose={() => setView(null)} />}
    </>
  );
}
