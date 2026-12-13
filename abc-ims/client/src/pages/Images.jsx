import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, session, fmtDate } from '../api';
import { useLoad, Modal, Err, useToast, AuthImage, Empty } from '../ui';

export function UploadModal({ patients, meta, presetPatient, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ patientId: presetPatient || patients[0]?.id || '', modality: meta.modalities[0], disease: meta.diseases[0], notes: '' });
  const [file, setFile] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); if (!file) return setErr('Choose an image file'); setBusy(true); setErr('');
    const fd = new FormData(); Object.entries(f).forEach(([k, v]) => fd.append(k, v)); fd.append('file', file);
    try { await api.upload('/images', fd); toast('Image uploaded and classified'); onDone(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Upload medical image" onClose={onClose}>
      <form onSubmit={submit}><Err msg={err} />
        <label>Patient<select value={f.patientId} onChange={set('patientId')} required disabled={!!presetPatient}>{patients.map((p) => <option key={p.id} value={p.id}>#{p.id} – {p.name}</option>)}</select></label>
        <div className="row2">
          <label>Modality<select value={f.modality} onChange={set('modality')}>{meta.modalities.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label>Disease type<select value={f.disease} onChange={set('disease')}>{meta.diseases.map((m) => <option key={m}>{m}</option>)}</select></label>
        </div>
        <label>Image file <small>(PNG, JPG, GIF, WEBP, BMP or DICOM .dcm, max 25 MB)</small><input type="file" accept=".png,.jpg,.jpeg,.gif,.webp,.bmp,.dcm,image/*" onChange={(e) => setFile(e.target.files[0])} required /></label>
        <label>Notes<textarea rows="2" value={f.notes} onChange={set('notes')} /></label>
        <div className="actions"><button type="button" className="ghost" onClick={onClose}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button></div>
      </form>
    </Modal>
  );
}

export function ImageViewer({ img, onClose }) {
  return (
    <Modal title={`Image #${img.id} – ${img.modality} / ${img.disease}`} onClose={onClose} wide>
      <AuthImage id={img.id} alt={img.originalName} className="viewer" />
      <p className="muted">Patient #{img.patientId} · {img.originalName} · uploaded by {img.uploadedBy} on {fmtDate(img.uploadedAt)}{img.notes && <> · {img.notes}</>}</p>
    </Modal>
  );
}

export default function Images() {
  const role = session.get().user.role; const toast = useToast();
  const [flt, setFlt] = useState({ modality: '', disease: '' }); const [up, setUp] = useState(false); const [view, setView] = useState(null);
  const meta = useLoad(() => api.get('/images/meta')); const pats = useLoad(() => api.get('/patients'));
  const qs = new URLSearchParams(Object.entries(flt).filter(([, v]) => v)).toString();
  const { data, error, reload } = useLoad(() => api.get('/images?' + qs), [qs]);
  const remove = async (i) => { if (!confirm(`Delete image #${i.id}?`)) return; try { await api.del('/images/' + i.id); toast('Image deleted'); reload(); } catch (x) { toast(x.message, 'err'); } };
  const reclass = async (i, disease) => { try { await api.put(`/images/${i.id}/classify`, { disease }); toast('Reclassified'); reload(); } catch (x) { toast(x.message, 'err'); } };
  return (
    <>
      <div className="head"><h1>Medical images {data && <span className="pill">{data.length}</span>}</h1><button className="primary" onClick={() => setUp(true)} disabled={!meta.data || !pats.data?.patients.length}>+ Upload image</button></div>
      {meta.data && <div className="filters">
        <select value={flt.modality} onChange={(e) => setFlt({ ...flt, modality: e.target.value })}><option value="">All modalities</option>{meta.data.modalities.map((m) => <option key={m}>{m}</option>)}</select>
        <select value={flt.disease} onChange={(e) => setFlt({ ...flt, disease: e.target.value })}><option value="">All disease types</option>{meta.data.diseases.map((m) => <option key={m}>{m}</option>)}</select>
      </div>}
      <Err msg={error} />
      {data && data.length === 0 ? <div className="card"><Empty>No images match. Upload one to begin.</Empty></div> :
        <div className="gallery">{data?.map((i) => (
          <figure key={i.id} className="card tile">
            <AuthImage id={i.id} alt={i.originalName} className="thumb" onClick={() => setView(i)} />
            <figcaption>
              <div><span className="badge blue">{i.modality}</span> <span className="badge gray">{i.disease}</span></div>
              <small>Patient <Link to={`/patients/${i.patientId}`}>#{i.patientId}</Link> · {fmtDate(i.uploadedAt)}</small>
              <div className="tile-actions">
                <select value={i.disease} onChange={(e) => reclass(i, e.target.value)} aria-label="Reclassify disease">{meta.data?.diseases.map((d) => <option key={d}>{d}</option>)}</select>
                {role === 'admin' && <button className="small danger" onClick={() => remove(i)}>Delete</button>}
              </div>
            </figcaption>
          </figure>))}</div>}
      {up && meta.data && pats.data && <UploadModal patients={pats.data.patients} meta={meta.data} onClose={() => setUp(false)} onDone={() => { setUp(false); reload(); }} />}
      {view && <ImageViewer img={view} onClose={() => setView(null)} />}
    </>
  );
}
