import { state, go, stopTick, $app, errBox } from './utils.js';
import { api } from './api.js';
import { getTokens, setTokens } from './session.js';
import { renderLogin, renderTrocaSenha, renderEsqueci, renderRedefinir } from './pages/login.js';
import { pageAlunoHome, pageAlunoDisciplina, pageBoletim, pageHistorico, pageAgenda } from './pages/aluno.js';
import { pageProfessorHome, pageMinhasTurmas } from './pages/professor.js';
import { pageGrade, pagePerfil } from './pages/perfil.js';
import { pageTurma, pageMatricula } from './pages/turma.js';
import { pageAula } from './pages/aula.js';
import { renderAdmin } from './pages/admin.js';

// Controle de acesso: cada perfil só enxerga as próprias rotas (o backend também valida por papel).
const comuns = { perfil: pagePerfil };
const routes = {
  ESTUDANTE: { '': pageAlunoHome, disciplina: pageAlunoDisciplina, boletim: pageBoletim, historico: pageHistorico, agenda: pageAgenda, grade: pageGrade, ...comuns },
  PROFESSOR: { '': pageProfessorHome, pauta: a => pageAula(a, {}), turmas: pageMinhasTurmas, turma: a => pageTurma(a, {}), matricula: a => pageMatricula(a, {}), grade: pageGrade, ...comuns },
  ADMIN: { '': renderAdmin, admin: renderAdmin, ...comuns }
};
// Rotas que funcionam sem login (link do e-mail de redefinição de senha).
const publicas = { esqueci: renderEsqueci, redefinir: renderRedefinir };

async function nav() {
  stopTick();
  document.querySelectorAll('.modal-bg').forEach(m => m.remove());
  const [name, ...rest] = location.hash.slice(1).split('/');
  const arg = rest.join('/');
  if (publicas[name]) return publicas[name](arg);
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
    state.role = perfis.includes(salvo) ? salvo : ['ESTUDANTE', 'PROFESSOR', 'ADMIN'].find(p => perfis.includes(p)) || null;
  }
  if (!state.role) {
    $app.innerHTML = `<div class="wrap">${errBox('Seu usuário não tem perfil de aluno, professor ou administrador ativo. Procure a secretaria.')}
      <button class="btn outline" id="sair" style="margin-top:12px">Sair</button></div>`;
    $app.querySelector('#sair').onclick = async () => { (await import('./ui/layout.js')).sair(); };
    return;
  }
  const page = routes[state.role][name];
  if (!page) return location.hash.slice(1) === '' ? null : go('');
  try { await page(arg); }
  catch (e) { console.error(e); }
}
window.addEventListener('hashchange', nav);
window.addEventListener('pd:nav', nav);
window.addEventListener('pd:logout', () => { state.me = null; state.role = null; renderLogin('Sessão expirada. Entre novamente.'); });
nav();
