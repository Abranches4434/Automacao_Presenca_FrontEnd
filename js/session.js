// Tokens JWT ficam em sessionStorage (somem ao fechar a aba). Trade-off: acessível a JS da página (XSS).
const K = 'pd_tokens';
export const getTokens = () => { try { return JSON.parse(sessionStorage.getItem(K) || 'null'); } catch { return null; } };
export const setTokens = t => (t ? sessionStorage.setItem(K, JSON.stringify(t)) : sessionStorage.removeItem(K));
