import { api } from '../api.js';
import { $app, state, errBox, stopTick, go } from '../utils.js';
import { layout } from '../ui/layout.js';
import { setTokens } from '../session.js';
import { esc, toast, msgErro, gradeHtml, opcoesApi, lbl, tag } from '../ui/kit.js';
import { renderLogin } from './login.js';

const NOME = { ESTUDANTE: 'Aluno', PROFESSOR: 'Professor', ADMIN: 'Administrador' };

export async function pagePerfil() {
  stopTick();
  const { usuario, perfis, estudante, professor } = state.me;
  const c = layout('Meu perfil', usuario.email, `
    <div class="card"><h2 class="title">Dados pessoais</h2>
      <div style="margin-top:8px">${perfis.map(p => tag(NOME[p] || p, 'p')).join(' ')}</div>
      ${estudante ? `<p class="muted" style="margin-top:8px">RA ${esc(estudante.registroAcademico || '—')} · ${esc(estudante.curso?.nome || '')} · ${lbl('SituacaoAcademica', estudante.situacaoAcademica)}</p>` : ''}
      ${professor ? `<p class="muted" style="margin-top:4px">Registro ${esc(professor.registro)} · ${esc(professor.departamento)}${professor.titulacao ? ' · ' + lbl('Titulacao', professor.titulacao) : ''}</p>` : ''}
      <form id="fp" novalidate><div class="fgrid">
        <div><label for="pn">Nome</label><input id="pn" maxlength="100" value="${esc(usuario.nome)}"></div>
        <div><label for="pe">E-mail</label><input id="pe" type="email" maxlength="150" value="${esc(usuario.email)}"></div></div>
        <div class="err" id="errp" role="alert"></div><button class="btn" style="margin-top:14px">Salvar dados</button></form></div>
    <div class="card" style="margin-top:12px"><h2 class="title">Trocar senha</h2>
      <form id="fs" novalidate><div class="fgrid">
        <div><label for="sa">Senha atual</label><input id="sa" type="password" autocomplete="current-password"></div>
        <div><label for="sn">Nova senha</label><input id="sn" type="password" autocomplete="new-password"></div>
        <div><label for="sc">Confirme a nova senha</label><input id="sc" type="password" autocomplete="new-password"></div></div>
        <p class="muted" style="margin-top:6px">8 a 72 caracteres, com pelo menos uma letra e um número.</p>
        <div class="err" id="errs" role="alert"></div><button class="btn" style="margin-top:14px">Trocar senha</button></form></div>
    <div class="card" style="margin-top:12px"><h2 class="title">Sessões</h2>
      <p class="muted" style="margin-top:4px">Encerra o acesso em todos os dispositivos e navegadores (inclusive este).</p>
      <button class="btn danger" id="todos" style="margin-top:12px">Sair de todos os dispositivos</button></div>`);

  c.querySelector('#fp').onsubmit = async ev => {
    ev.preventDefault();
    const err = c.querySelector('#errp'); err.textContent = '';
    try {
      await api.atualizarPerfil({ nome: c.querySelector('#pn').value.trim(), email: c.querySelector('#pe').value.trim() });
      state.me = await api.me(); toast('Dados atualizados.'); pagePerfil();
    } catch (e) { err.textContent = msgErro(e); }
  };
  c.querySelector('#fs').onsubmit = async ev => {
    ev.preventDefault();
    const err = c.querySelector('#errs'); err.textContent = '';
    const antiga = c.querySelector('#sa').value, nova = c.querySelector('#sn').value;
    if (nova !== c.querySelector('#sc').value) { err.textContent = 'As senhas não conferem.'; return; }
    try { await api.trocarSenha(antiga, nova); }
    catch (e) { err.textContent = msgErro(e); return; }
    // PATCH /me/senha revoga todos os refresh tokens: entra de novo com a nova senha para continuar logado.
    try { await api.login(state.me.usuario.email, nova); toast('Senha alterada.'); pagePerfil(); }
    catch { setTokens(null); state.me = null; renderLogin('Senha alterada. Entre novamente com a nova senha.'); }
  };
  c.querySelector('#todos').onclick = async () => {
    if (!confirm('Sair de todos os dispositivos? Você precisará entrar novamente.')) return;
    try { await api.logoutTodos(); } catch (e) { toast(msgErro(e), true); return; }
    setTokens(null); state.me = null; state.role = null;
    history.replaceState(null, '', location.pathname); renderLogin('Você saiu de todos os dispositivos.');
  };
}

// Grade semanal do perfil ativo (aluno ou professor), com escolha do período letivo.
export async function pageGrade(periodoId = '') {
  stopTick();
  const perfil = state.role;
  let g, periodos;
  try {
    [g, periodos] = await Promise.all([api.minhaGrade(perfil, periodoId || undefined), opcoesApi(api.periodos.listar, p => `${p.nome} · ${lbl('PeriodoSituacao', p.situacao)}`)]);
  } catch (e) { layout('Grade semanal', '', errBox(e)); return; }
  const sel = periodoId || g?.periodo?.id || '';
  const c = layout('Grade semanal', perfil === 'PROFESSOR' ? 'Horários das minhas turmas' : 'Horários das minhas disciplinas', `
    <div class="toolbar"><div style="min-width:240px"><label for="per" style="margin-top:0">Período letivo</label>
      <select id="per"><option value="">Período atual</option>${periodos.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
    ${gradeHtml(g, { mostrarProfessor: perfil !== 'PROFESSOR' })}`);
  c.querySelector('#per').onchange = ev => go('grade' + (ev.target.value ? '/' + ev.target.value : ''));
}
