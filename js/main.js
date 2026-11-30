import { state, go, stopTick, $app, errBox } from './utils.js';
import { api } from './api.js';
import { getTokens, setTokens } from './session.js';
import { renderLogin, renderTrocaSenha } from './pages/login.js';
import { pageAlunoHome, pageAlunoDisciplina } from './pages/aluno.js';
import { pageProfessorHome, pagePauta } from './pages/professor.js';
import { layout, sair } from './ui/layout.js';

// Controle de acesso: cada perfil só enxerga as próprias rotas (o backend também valida por papel).
const routes = {
  ESTUDANTE: { '': pageAlunoHome, disciplina: pageAlunoDisciplina },
  PROFESSOR: { '': pageProfessorHome, pauta: pagePauta }
};

async function nav() {
  stopTick();
  if (!getTokens()) { state.me = null; return renderLogin(); }
  if (sessionStorage.getItem('pd_temp')) return renderTrocaSenha();
  if (!state.me) {
    try { state.me = await api.me(); }
    catch (e) {
      if (e.status === 401) { setTokens(null); return renderLogin('Sessão expirada. Entre novamente.'); }
      if (e.status === 403) return renderTrocaSenha();
      $app.innerHTML = `<div class="wrap">${errBox(e)}</div>`; return;
    }
    const perfis = state.me.perfis;
    const salvo = sessionStorage.getItem('pd_role');
    state.role = perfis.includes(salvo) ? salvo : perfis.includes('ESTUDANTE') ? 'ESTUDANTE' : perfis.includes('PROFESSOR') ? 'PROFESSOR' : null;
  }
  if (!state.role) { // usuário só administrador
    layout('Presença Digital', state.me.usuario.nome, '<div class="card"><div class="title">Perfil administrativo</div><p class="muted">Esta versão do frontend atende aluno e professor. O painel de administração não está incluído.</p></div>');
    return;
  }
  const [name, arg] = location.hash.slice(1).split('/');
  const page = routes[state.role][name];
  if (!page) return location.hash.slice(1) === '' ? null : go('');
  page(arg);
}
window.addEventListener('hashchange', nav);
window.addEventListener('pd:nav', nav);
window.addEventListener('pd:logout', () => { state.me = null; renderLogin('Sessão expirada. Entre novamente.'); });
nav();
