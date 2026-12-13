import { Link } from 'react-router-dom';
import { api, session, money, fmtDate } from '../api';
import { useLoad, Err } from '../ui';

export default function Dashboard() {
  const role = session.get().user.role;
  const canBill = ['admin', 'finance', 'doctor'].includes(role);
  const { data, error } = useLoad(async () => {
    const [pc, tasks, reports, images] = await Promise.all([
      api.get('/patients/count'), api.get('/workflow/tasks?limit=8'),
      ['admin', 'doctor', 'radiologist'].includes(role) ? api.get('/reports') : Promise.resolve([]),
      ['admin', 'doctor', 'radiologist'].includes(role) ? api.get('/images') : Promise.resolve([]),
    ]);
    const billing = canBill ? await api.get('/billing/summary') : null;
    return { pc: pc.count, tasks, reports, images, billing };
  });
  if (error) return <Err msg={error} />;
  if (!data) return <p>Loading…</p>;
  const drafts = data.reports.filter((r) => r.status === 'DRAFT');
  return (
    <>
      <div className="page-heading"><h1>Dashboard</h1></div>
      <div className="stats">
        <div className="stat"><small>Total patients</small><b>{data.pc}</b></div>
        <div className="stat"><small>Images stored</small><b>{data.images.length}</b></div>
        <div className="stat"><small>Reports awaiting confirmation</small><b>{drafts.length}</b></div>
        {data.billing && <div className="stat"><small>Group total cost</small><b>{money(data.billing.groupTotal)}</b></div>}
      </div>
      <div className="grid2">
        <section className="card">
          <h3>Recent workflow tasks</h3>
          {data.tasks.length === 0 ? <p className="muted">No tasks yet. Upload an image to start the workflow.</p> :
            <table><thead><tr><th>When</th><th>Task</th><th>Patient</th><th>By</th><th className="r">Cost</th></tr></thead>
              <tbody>{data.tasks.map((t) => <tr key={t.id}><td>{fmtDate(t.at)}</td><td>{t.type}</td><td><Link to={`/patients/${t.patientId}`}>#{t.patientId}</Link></td><td>{t.staffName}</td><td className="r">{money(t.cost)}</td></tr>)}</tbody></table>}
        </section>
        <section className="card">
          <h3>Workflow</h3>
          <ol className="flow">
            <li><b>Register patient</b><small>Patients → Add</small></li>
            <li><b>Upload &amp; classify image</b><small>Images → Upload (modality + disease)</small></li>
            <li><b>Draft report</b><small>Reports → New report</small></li>
            <li><b>Confirm diagnosis</b><small>Doctor / radiologist confirms → cost posted</small></li>
          </ol>
        </section>
      </div>
    </>
  );
}
