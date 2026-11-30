import { ico } from '../icons.js';
import { api } from '../api.js';
import { $app, esc, state, go, stopTick, errBox } from '../utils.js';
import { POLL_MS } from '../config.js';
import { layout } from '../ui/layout.js';
import { fmtDate, fmtHM, fmtDateTime, fmtPct, badge, STATUS_AULA, todayBR } from '../format.js';

function cartaoAula(a) {
  const p = a.minhaPresenca;
  const ok = p?.situacao === 'PRESENTE';
  const aberta = a.status === 'CHAMADA_ABERTA' && !ok;
  const info = `${fmtHM(a.horaInicio)}–${fmtHM(a.horaFim)}${a.sala ? ' · ' + esc(a.sala) : ''}`;
  let msg, extra = '';
  if (ok) msg = `Presença registrada em ${fmtDateTime(p.registradaEm)}`;
  else if (aberta) {
    msg = 'Chamada aberta — informe o código do professor';
    extra = `<form class="row" data-checkin="${a.id}" style="margin-top:12px"><input class="codebox" maxlength="20" placeholder="CÓDIGO" autocomplete="off" aria-label="Código da chamada">
      <button class="btn sm">Registrar</button></form><div class="err" data-err="${a.id}" role="alert"></div>`;
  } else if (p?.situacao === 'AUSENTE') msg = 'Sem registro de presença';
  else if (p?.situacao === 'JUSTIFICADA') msg = 'Falta justificada';
  else msg = `Presença não registrada · ${STATUS_AULA[a.status] || ''}`;
  return `<div class="card ${ok ? 'done' : ''}"><div class="row"><div class="pin ${ok ? 'ok' : ''}">${ico(ok ? 'chk' : 'out')}</div>
    <div class="grow"><div class="title">${esc(a.disciplinaNome || 'Aula')}</div>
    <div class="muted" style="${ok ? 'color:var(--on-primary-soft)' : ''}">${info}</div>
    <div class="muted" style="${ok ? 'color:var(--on-primary-soft)' : ''}">${msg}</div></div></div>${extra}</div>`;
}

export async function pageAlunoHome() {
  stopTick();
  const nome = state.me.usuario.nome.split(' ')[0];
  let aulas, mats, freqs;
  try {
    [aulas, mats] = await Promise.all([api.minhasAulasHoje('ESTUDANTE'), api.minhasMatriculas()]);
    const ativas = mats.content.filter(m => m.situacao === 'ATIVA' || m.situacao === 'TRANCADA');
    freqs = await Promise.all(ativas.map(m => api.minhaFrequencia(m.id).catch(() => null)));
    mats = ativas;
  } catch (e) { layout('Olá, ' + nome, todayBR(), errBox(e)); return; }

  const lista = mats.map((m, i) => {
    const f = freqs[i]?.resumo, pct = f?.frequenciaParcial;
    return `<div class="card click" data-go="disciplina/${m.id}">
      <div class="row between"><div class="title">${esc(m.turma.disciplinaNome)}</div><span class="muted">${esc(m.turma.disciplinaCodigo)}</span></div>
      <div class="muted" style="margin-top:4px">Frequência ${fmtPct(pct)} · ${f ? f.aulasPresentes : 0}/${f ? f.totalAulas : 0} aulas</div>
      <div class="bar"><i style="width:${Math.min(100, Math.max(0, Number(pct) || 0))}%"></i></div></div>`;
  }).join('') || '<div class="card muted">Você não possui disciplinas em curso.</div>';

  layout('Olá, ' + nome, `Hoje, ${todayBR()}`, `
    <h2 class="sec" style="margin-top:4px">Presença de hoje</h2>
    <div class="grid cols">${aulas.map(cartaoAula).join('') || `<div class="card"><div class="row"><div class="pin">${ico('out')}</div><div><div class="title">Presença não registrada</div><div class="muted">Nenhuma aula hoje.</div></div></div></div>`}</div>
    <h2 class="sec">Minhas disciplinas</h2><div class="grid cols">${lista}</div>`);

  $app.querySelectorAll('.card.click').forEach(c => c.onclick = () => go(c.dataset.go));
  $app.querySelectorAll('[data-checkin]').forEach(f => f.onsubmit = async ev => {
    ev.preventDefault();
    const id = f.dataset.checkin, err = $app.querySelector(`[data-err="${id}"]`);
    const codigo = f.querySelector('input').value.trim().toUpperCase();
    if (!codigo) { err.textContent = 'Informe o código.'; return; }
    f.querySelector('button').disabled = true; err.textContent = '';
    try { await api.checkin(id, codigo); pageAlunoHome(); }
    catch (e) { err.textContent = e.message; f.querySelector('button').disabled = false; }
  });
  // Atualiza sozinho enquanto há chamada aberta, sem apagar o que o aluno está digitando.
  if (aulas.some(a => a.status === 'CHAMADA_ABERTA' && a.minhaPresenca?.situacao !== 'PRESENTE')) {
    state.tick = setInterval(() => {
      const typing = [...$app.querySelectorAll('.codebox')].some(i => i.value || document.activeElement === i);
      if (!typing && location.hash.slice(1) === '') pageAlunoHome();
    }, POLL_MS);
  }
}

export async function pageAlunoDisciplina(id) {
  stopTick();
  let f;
  try { f = await api.minhaFrequencia(id); }
  catch (e) { layout('Disciplina', '', errBox(e), ''); return; }
  const r = f.resumo;
  const faltas = f.aulas.filter(a => a.situacao === 'AUSENTE').length;
  const linhas = [...f.aulas].reverse().map(a => `<tr><td>${fmtDate(a.data)}</td><td>${fmtHM(a.horaInicio)}</td>
    <td>${a.registradaEm ? fmtDateTime(a.registradaEm) : (a.situacao === 'AUSENTE' ? 'Sem registro de presença' : '—')}</td>
    <td>${a.situacao ? badge(a.situacao, a.origem) : `<span class="muted">${STATUS_AULA[a.statusAula] || ''}</span>`}</td></tr>`).join('')
    || '<tr><td colspan="4" class="muted">Sem aulas registradas.</td></tr>';
  layout(f.disciplinaNome, 'Histórico de presenças e faltas', `
    <div class="stats"><div class="card stat"><b>${fmtPct(r.frequenciaParcial)}</b><span>Frequência</span></div>
    <div class="card stat"><b>${r.aulasPresentes}/${r.totalAulas}</b><span>Aulas</span></div>
    <div class="card stat f"><b>${faltas}</b><span>Faltas</span></div></div>
    ${r.emRisco ? '<div class="card err-card" style="margin-top:12px"><b>Frequência em risco.</b><p class="muted">Máxima atingível: ' + fmtPct(r.frequenciaMaximaAtingivel) + '</p></div>' : ''}
    <h2 class="sec">Registros</h2><div class="card tw"><table class="tbl"><thead><tr><th>Dia</th><th>Hora da aula</th><th>Registro de presença</th><th>Status</th></tr></thead><tbody>${linhas}</tbody></table></div>`, '');
}
