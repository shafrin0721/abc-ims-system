import { Link } from 'react-router-dom';
import { api, money, fmtDate } from '../api';
import { useLoad, Err } from '../ui';

export default function Billing() {
  const { data, error } = useLoad(async () => {
    const [summary, prices, tasks] = await Promise.all([api.get('/billing/summary'), api.get('/billing/prices'), api.get('/workflow/tasks?limit=50')]);
    return { summary, prices, tasks };
  });
  if (error) return <Err msg={error} />;
  if (!data) return <p>Loading…</p>;
  const { summary, prices, tasks } = data;
  return (
    <>
      <h1>Billing</h1>
      <div className="stats">
        <div className="stat"><small>Total cost – all patients</small><b>{money(summary.groupTotal)}</b></div>
        <div className="stat"><small>Total number of patients</small><b>{summary.patientCount}</b></div>
        <div className="stat"><small>Average cost per patient</small><b>{money(summary.patientCount ? summary.groupTotal / summary.patientCount : 0)}</b></div>
      </div>
      <div className="grid2">
        <section className="card flush"><h3 className="pad">Cost per patient</h3>
          <table><thead><tr><th>ID</th><th>Patient</th><th className="r">Total cost</th></tr></thead>
            <tbody>{summary.byPatient.map((p) => <tr key={p.patientId}><td><Link to={`/patients/${p.patientId}`}>#{p.patientId}</Link></td><td>{p.name}</td><td className="r">{money(p.total)}</td></tr>)}</tbody>
            <tfoot><tr><td colSpan="2"><b>Group total</b></td><td className="r"><b>{money(summary.groupTotal)}</b></td></tr></tfoot></table></section>
        <section className="card"><h3>Price list</h3>
          <table><tbody>
            {Object.entries(prices.UPLOAD).map(([m, v]) => <tr key={m}><td>Image upload – {m}</td><td className="r">{money(v)}</td></tr>)}
            <tr><td>Classification</td><td className="r">{money(prices.CLASSIFY)}</td></tr>
            <tr><td>Draft report</td><td className="r">{money(prices.REPORT_DRAFT)}</td></tr>
            <tr><td>Confirm report</td><td className="r">{money(prices.REPORT_CONFIRM)}</td></tr></tbody></table></section>
      </div>
      <section className="card flush"><h3 className="pad">Time-stamped task log</h3>
        <table><thead><tr><th>When</th><th>Task</th><th>Patient</th><th>Staff</th><th>Note</th><th className="r">Cost</th></tr></thead>
          <tbody>{tasks.map((t) => <tr key={t.id}><td>{fmtDate(t.at)}</td><td>{t.type}</td><td><Link to={`/patients/${t.patientId}`}>#{t.patientId}</Link></td><td>{t.staffName}</td><td>{t.note}</td><td className="r">{money(t.cost)}</td></tr>)}</tbody></table></section>
    </>
  );
}
