import { ico } from '../icons.js';
import { $app, esc, state, go, emit, stopTick } from '../utils.js';
import { api } from '../api.js';
import { getTokens, setTokens } from '../session.js';

export async function sair() {
  stopTick();
  await api.logout(getTokens()?.refreshToken);
  setTokens(null); state.me = null; state.role = null;
  go(''); emit('pd:nav');
}

export function layout(title, sub, body, back) {
  const { me, role } = state;
  const items = role === 'ESTUDANTE' ? [['', 'Início']] : [['', 'Aulas de hoje']];
  const links = items.map(([h, l]) => `<button class="nav on" data-go="${h}">${l}</button>`).join('');
  const outro = me.perfis.filter(p => p === 'ESTUDANTE' || p === 'PROFESSOR').find(p => p !== role);
  const troca = outro ? `<button class="nav" id="swap">Ver como ${outro === 'PROFESSOR' ? 'professor' : 'aluno'}</button>` : '';
  $app.innerHTML = `<div class="shell">
    <aside class="side"><div class="brand"><div class="pin ok" style="width:40px;height:40px">${ico('chk')}</div><div>Presença Digital<br><small>Chamada automática por proximidade</small></div></div>${links}${troca}
      <div style="flex:1"></div><small>${esc(me.usuario.nome)}</small><button class="nav" id="out">Sair</button></aside>
    <div class="main">
      <header class="head"><div class="wrap">${back ? `<button class="back" data-go="${back}">← Voltar</button>` : ''}<h1>${esc(title)}</h1><p>${esc(sub)}</p></div></header>
      <div class="wrap" id="content">${body}</div>
      <nav class="tabs">${links}${troca ? troca.replace('id="swap"', 'id="swap2"') : ''}<button class="nav" id="out2">Sair</button></nav></div></div>`;
  $app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $app.querySelectorAll('#out,#out2').forEach(b => b.onclick = sair);
  $app.querySelectorAll('#swap,#swap2').forEach(b => b.onclick = () => {
    state.role = outro; sessionStorage.setItem('pd_role', outro); go(''); emit('pd:nav');
  });
}
