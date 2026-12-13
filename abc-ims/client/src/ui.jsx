import { useEffect, useState, createContext, useContext, useCallback } from 'react';
import { api } from './api';

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h3>{title}</h3><button className="icon" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((msg, type = 'ok') => {
    const id = Math.random();
    setItems((x) => [...x, { id, msg, type }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">{items.map((t) => <div key={t.id} className={'toast ' + t.type}>{t.msg}</div>)}</div>
    </ToastCtx.Provider>
  );
}

export function AuthImage({ id, alt, className, onClick }) {
  const [url, setUrl] = useState(null); const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true, u;
    api.imageBlobUrl(id).then((x) => { u = x; live ? setUrl(x) : URL.revokeObjectURL(x); }).catch(() => live && setErr(true));
    return () => { live = false; u && URL.revokeObjectURL(u); };
  }, [id]);
  if (err) return <div className={'img-fallback ' + (className || '')}>Preview unavailable<br /><small>(e.g. DICOM file)</small></div>;
  if (!url) return <div className={'img-fallback ' + (className || '')}>Loading…</div>;
  return <img src={url} alt={alt} className={className} onClick={onClick} />;
}

export function useLoad(fn, deps = []) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const reload = useCallback(() => {
    set((s) => ({ ...s, loading: true }));
    return fn().then((data) => set({ data, error: null, loading: false })).catch((error) => set({ data: null, error: error.message, loading: false }));
  }, deps); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

export const Status = ({ s }) => <span className={'badge ' + (s === 'CONFIRMED' ? 'green' : 'amber')}>{s}</span>;
export const Err = ({ msg }) => msg ? <div className="alert" role="alert">{msg}</div> : null;
export const Empty = ({ children }) => <div className="empty">{children}</div>;
