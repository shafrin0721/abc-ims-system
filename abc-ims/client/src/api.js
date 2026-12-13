const KEY = 'ims.session';
export const session = {
  get: () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  set: (s) => localStorage.setItem(KEY, JSON.stringify(s)),
  clear: () => localStorage.removeItem(KEY),
};

async function request(method, path, body, isForm) {
  const s = session.get();
  const headers = {};
  if (s?.token) headers.Authorization = 'Bearer ' + s.token;
  if (body && !isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch('/api' + path, { method, headers, body: isForm ? body : body ? JSON.stringify(body) : undefined });
  if (res.status === 401 && s) { session.clear(); window.location.assign('/login'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b),
  put: (p, b) => request('PUT', p, b),
  del: (p) => request('DELETE', p),
  upload: (p, form) => request('POST', p, form, true),
  async imageBlobUrl(id) {
    const s = session.get();
    const res = await fetch(`/api/images/${id}/file`, { headers: { Authorization: 'Bearer ' + s?.token } });
    if (!res.ok) throw new Error('Could not load image');
    return URL.createObjectURL(await res.blob());
  },
};
export const fmtDate = (iso) => iso ? new Date(iso).toLocaleString() : '—';
export const money = (n) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
