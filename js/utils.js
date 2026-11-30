export const $app = document.getElementById('app');
export { esc } from './format.js';
export const go = h => { location.hash = h; };
export const emit = name => window.dispatchEvent(new Event(name));

// Estado compartilhado: me = resposta de GET /me; role = perfil ativo (ESTUDANTE | PROFESSOR)
export const state = { me: null, role: null, tick: null };
export const stopTick = () => { clearInterval(state.tick); state.tick = null; };
export const errBox = e => `<div class="card err-card" role="alert"><b>Não foi possível carregar.</b><p class="muted">${(e && e.message) || e}</p></div>`;
