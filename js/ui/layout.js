import { ico } from '../icons.js';
import { $app, esc, state, go, emit, stopTick } from '../utils.js';
import { api } from '../api.js';
import { getTokens, setTokens } from '../session.js';

export async function sair() {
  stopTick();
  await api.logout(getTokens()?.refreshToken);
  setTokens(null); state.me = null; state.role = null;
  sessionStorage.removeItem('pd_role');
  go(''); emit('pd:nav');
}

// Menu por perfil: [hash, rótulo, aparece nas abas do celular?]
const MENU = {
  ESTUDANTE: [['', 'Início', 1], ['agenda', 'Aulas', 1], ['boletim', 'Boletim', 1], ['historico', 'Histórico', 0], ['grade', 'Grade semanal', 0], ['perfil', 'Perfil', 1]],
  PROFESSOR: [['', 'Aulas de hoje', 1], ['turmas', 'Minhas turmas', 1], ['grade', 'Grade semanal', 1], ['perfil', 'Perfil', 1]],
  ADMIN: [['', 'Painel', 1], ['admin/usuarios', 'Usuários', 0], ['admin/estudantes', 'Estudantes', 0], ['admin/professores', 'Professores', 0],
    ['admin/cursos', 'Cursos', 0], ['admin/disciplinas', 'Disciplinas', 0], ['admin/periodos', 'Períodos letivos', 0],
    ['admin/dias-nao-letivos', 'Dias não letivos', 0], ['admin/turmas', 'Turmas', 0], ['admin/matriculas', 'Matrículas', 0],
    ['admin/aulas', 'Aulas', 0], ['admin/auditoria', 'Auditoria', 0], ['perfil', 'Perfil', 1]]
};
export const VOLTAR = '__voltar';
const NOME_PERFIL ={ ESTUDANTE: 'aluno', PROFESSOR: 'professor', ADMIN: 'administrador' };

const ativo = h => {
  const atual = location.hash.slice(1);
  if (h === '') return MENU[state.role].every(([x]) => !x || !(atual === x || atual.startsWith(x + '/'))) && !atual.startsWith('perfil');
  return atual === h || atual.startsWith(h + '/');
};

export function trocarPerfil(perfil) {
  state.role = perfil; sessionStorage.setItem('pd_role', perfil); go(''); emit('pd:nav');
}

export function layout(title, sub, body, back) {
  const { me, role } = state;
  const menu = MENU[role] || [];
  const btn = ([h, l]) => `<button class="nav ${ativo(h) ? 'on' : ''}" data-go="${h}">${l}</button>`;
  const outros = me.perfis.filter(p => MENU[p] && p !== role);
  const troca = outros.map(p => `<button class="nav" data-swap="${p}">Ver como ${NOME_PERFIL[p]}</button>`).join('');
  $app.innerHTML = `<div class="shell">
    <aside class="side"><div class="brand"><div class="pin ok" style="width:40px;height:40px">${ico('chk')}</div><div>Presença Digital<br><small>Chamada automática por proximidade</small></div></div>${menu.map(btn).join('')}${troca}
      <div style="flex:1"></div><small>${esc(me.usuario.nome)} · ${NOME_PERFIL[role] || ''}</small><button class="nav" data-out>Sair</button></aside>
    <div class="main">
      <header class="head"><div class="wrap">${back !== undefined && back !== null ? `<button class="back" data-go="${back}">← Voltar</button>` : ''}<h1>${esc(title)}</h1><p>${esc(sub)}</p></div></header>
      <div class="wrap" id="content">${body}</div>
      <nav class="tabs">${menu.filter(m => m[2]).map(btn).join('')}${troca}<button class="nav" data-out>Sair</button></nav></div></div>`;
  // back = VOLTAR volta para a tela anterior (telas de detalhe abertas de vários lugares)
  $app.querySelectorAll('[data-go]').forEach(b => b.onclick = () =>
    (b.dataset.go === VOLTAR ? (history.length > 1 ? history.back() : go('')) : go(b.dataset.go)));
  $app.querySelectorAll('[data-out]').forEach(b => b.onclick = sair);
  $app.querySelectorAll('[data-swap]').forEach(b => b.onclick = () => trocarPerfil(b.dataset.swap));
  return $app.querySelector('#content');
}
