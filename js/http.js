import { API_BASE } from './config.js';
import { getTokens, setTokens } from './session.js';

export class ApiError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; }
}

async function raw(path, { method = 'GET', body, auth = true, accept = 'application/json' } = {}) {
  const headers = { Accept: accept };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const t = getTokens();
  if (auth && t?.accessToken) headers.Authorization = `Bearer ${t.accessToken}`;
  try {
    return await fetch(API_BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, `Não foi possível conectar ao servidor (${API_BASE}). Verifique se o backend está no ar e se o CORS libera esta origem.`);
  }
}

let refreshing = null;
export async function refreshTokens() {
  const t = getTokens();
  if (!t?.refreshToken) return false;
  refreshing ??= (async () => {
    try {
      const r = await raw('/auth/refresh', { method: 'POST', body: { refreshToken: t.refreshToken }, auth: false });
      if (!r.ok) return false;
      setTokens(await r.json());
      return true;
    } catch { return false; } finally { refreshing = null; }
  })();
  return refreshing;
}

async function parse(r) {
  if (r.status === 204) return null;
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json().catch(() => null) : null;
  if (!r.ok) throw new ApiError(r.status, data?.message || `Erro ${r.status}`, data?.fields);
  return data;
}

// Monta a query string ignorando valores vazios: qs({ q: 'a', status: '' }) -> '?q=a'
export const qs = (o = {}) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.append(k, v); });
  const s = p.toString();
  return s ? '?' + s : '';
};

// Baixa um arquivo protegido (PDF/CSV). O nome vem do front: o CORS do backend não expõe Content-Disposition.
export async function download(path, nomeArquivo) {
  const opts = { accept: '*/*' };
  let r = await raw(path, opts);
  if (r.status === 401 && (await refreshTokens())) r = await raw(path, opts);
  if (!r.ok) return parse(r);
  const url = URL.createObjectURL(await r.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: nomeArquivo });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function http(path, opts = {}) {
  let r = await raw(path, opts);
  if (r.status === 401 && opts.auth !== false) {
    if (await refreshTokens()) r = await raw(path, opts);
    else { setTokens(null); window.dispatchEvent(new Event('pd:logout')); }
  }
  // Token emitido com senha temporária (flag no JWT) mas a senha já foi trocada: o refresh foi revogado no
  // PATCH /me/senha, então só um novo login gera token válido. Sem isso, toda rota protegida responde 403.
  if (r.status === 403 && opts.auth !== false) {
    const err = await parse(r).catch(e => e);
    if (/troca de senha obrigat/i.test(err?.message || '')) {
      setTokens(null); sessionStorage.removeItem('pd_temp'); window.dispatchEvent(new Event('pd:logout'));
    }
    throw err;
  }
  return parse(r);
}
