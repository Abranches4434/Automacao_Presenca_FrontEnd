import { api } from '../api.js';
import { $app, esc, state, go, stopTick, errBox } from '../utils.js';
import { POLL_MS } from '../config.js';
import { layout } from '../ui/layout.js';
import { fmtHM, fmtDate, fmtDateTime, badge, STATUS_AULA, todayBR } from '../format.js';

const restante = iso => {
  const ms = new Date(iso) - Date.now();
  if (!(ms > 0)) return 'Expirado';
  const s = Math.floor(ms / 1000);
  return `Expira em ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export async function pageProfessorHome() {
  stopTick();
  let aulas, chamadas = {};
  try {
    aulas = await api.minhasAulasHoje('PROFESSOR');
    await Promise.all(aulas.filter(a => a.status === 'CHAMADA_ABERTA').map(async a => { chamadas[a.id] = await api.chamada(a.id).catch(() => null); }));
  } catch (e) { layout('Aulas de hoje', todayBR(), errBox(e)); return; }

  const cards = aulas.map(a => {
    const c = chamadas[a.id];
    const aberta = a.status === 'CHAMADA_ABERTA';
    return `<div class="card"><div class="row between"><div><div class="title">${esc(a.disciplinaNome)}</div>
      <div class="muted">${fmtHM(a.horaInicio)}–${fmtHM(a.horaFim)}${a.sala ? ' · ' + esc(a.sala) : ''} · Turma ${esc(a.turmaCodigo)}</div></div>
      <span class="badge ${aberta ? 'b-p' : a.status === 'CANCELADA' ? 'b-f' : 'b-m'}">${STATUS_AULA[a.status]}</span></div>
      ${aberta && c ? `<div class="token" aria-label="Código da chamada">${esc(c.codigo)}</div>
        <p class="muted" style="text-align:center" data-exp="${esc(c.expiraEm)}">${restante(c.expiraEm)}</p>` : ''}
      <div class="err" data-err="${a.id}" role="alert"></div>
      <div class="row" style="margin-top:12px">
        ${aberta ? `<button class="btn danger grow" data-close="${a.id}">Fechar chamada</button>`
          : a.status === 'AGENDADA' ? `<button class="btn grow" data-open="${a.id}">Abrir chamada</button>` : '<span class="grow"></span>'}
        <button class="btn outline" data-go="pauta/${a.id}">Pauta</button></div></div>`;
  }).join('') || '<div class="card muted">Nenhuma aula hoje.</div>';

  layout('Aulas de hoje', todayBR(), `<div class="grid cols">${cards}</div>`);
  $app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  const run = (btn, id, fn) => async () => {
    btn.disabled = true;
    try { await fn(id); pageProfessorHome(); }
    catch (e) { $app.querySelector(`[data-err="${id}"]`).textContent = e.message; btn.disabled = false; }
  };
  $app.querySelectorAll('[data-open]').forEach(b => b.onclick = run(b, b.dataset.open, id => api.abrirChamada(id)));
  $app.querySelectorAll('[data-close]').forEach(b => b.onclick = () => {
    if (confirm('Fechar a chamada? Alunos sem registro receberão falta.')) run(b, b.dataset.close, id => api.encerrarChamada(id))();
  });
  let n = 0;
  if (aulas.some(a => a.status === 'CHAMADA_ABERTA')) state.tick = setInterval(() => {
    $app.querySelectorAll('[data-exp]').forEach(el => { el.textContent = restante(el.dataset.exp); });
    if (++n % (POLL_MS / 1000) === 0 && location.hash.slice(1) === '') pageProfessorHome();
  }, 1000);
}

export async function pagePauta(aulaId) {
  stopTick();
  let aula, pres, mats;
  try {
    aula = await api.aula(aulaId);
    [pres, mats] = await Promise.all([api.presencasDaAula(aulaId), api.matriculasDaTurma(aula.turmaId)]);
  } catch (e) { layout('Pauta', '', errBox(e), ''); return; }
  const porMat = new Map(pres.map(p => [p.matriculaId, p]));
  const ativas = mats.content.filter(m => m.situacao === 'ATIVA' || porMat.has(m.id));
  const rows = ativas.map(m => ({ m, p: porMat.get(m.id) }))
    .sort((a, b) => a.m.estudante.nome.localeCompare(b.m.estudante.nome, 'pt-BR'));
  const presentes = rows.filter(r => r.p?.situacao === 'PRESENTE').length;
  const linhas = rows.map(({ m, p }) => `<tr><td>${esc(m.estudante.nome)}<div class="muted">${esc(m.estudante.registroAcademico || '')}</div></td>
    <td>${p?.registradaEm ? fmtDateTime(p.registradaEm) : 'Sem registro de presença'}</td>
    <td>${p ? badge(p.situacao, p.origem) : '<span class="badge b-f">Falta</span>'}</td></tr>`).join('')
    || '<tr><td colspan="3" class="muted">Nenhum aluno matriculado.</td></tr>';
  layout('Pauta', `${aula.disciplinaNome} · ${fmtDate(aula.data)} · ${fmtHM(aula.horaInicio)}`, `
    <div class="stats"><div class="card stat"><b>${presentes}</b><span>Presentes</span></div>
    <div class="card stat f"><b>${rows.length - presentes}</b><span>Ausentes</span></div>
    <div class="card stat"><b>${rows.length}</b><span>Matriculados</span></div></div>
    <h2 class="sec">Alunos</h2><div class="card tw"><table class="tbl"><thead><tr><th>Aluno</th><th>Registro de presença</th><th>Status</th></tr></thead><tbody>${linhas}</tbody></table></div>`, '');
  if (aula.status === 'CHAMADA_ABERTA') state.tick = setInterval(() => {
    if (location.hash === `#pauta/${aulaId}`) pagePauta(aulaId);
  }, POLL_MS);
}
