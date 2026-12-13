import { useState } from 'react';
import { api, fmtDate } from '../api';
import { useLoad, Err } from '../ui';

export default function Audit() {
  const [entity, setEntity] = useState('');
  const { data, error, reload } = useLoad(() => api.get('/audit?limit=300' + (entity ? '&entity=' + entity : '')), [entity]);
  return (
    <>
      <div className="head"><h1>Audit log</h1><button className="ghost" onClick={reload}>Refresh</button></div>
      <p className="muted">Append-only record of access to and changes in patient data (NFR1).</p>
      <div className="filters"><select value={entity} onChange={(e) => setEntity(e.target.value)}><option value="">All entities</option>{['patient', 'staff', 'image', 'report', 'task'].map((x) => <option key={x}>{x}</option>)}</select></div>
      <Err msg={error} />
      <div className="card flush"><table><thead><tr><th>#</th><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Entity</th><th>Detail</th></tr></thead>
        <tbody>{data?.map((a) => <tr key={a.id}><td>{a.id}</td><td>{fmtDate(a.at)}</td><td>{a.actor}</td><td>{a.actorRole || '—'}</td><td><span className="badge gray">{a.action}</span></td><td>{a.entity ? `${a.entity} #${a.entityId}` : '—'}</td><td>{a.detail}</td></tr>)}</tbody></table></div>
    </>
  );
}
