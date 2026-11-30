import { api } from '../api.js';
import { $app, esc, state, go, stopTick, errBox } from '../utils.js';
import { POLL_MS } from '../config.js';
import { layout } from '../ui/layout.js';
import { fmtHM, fmtDate, STATUS_AULA, todayBR } from '../format.js';
import { restante, pedirDuracao } from './aula.js';
import { hojeISO, somarDias, lbl, tagSit, opcoesApi, opcoesDe, horario, itens, msgErro } from '../ui/kit.js';

let dia = null; // dia exibido em "Aulas de hoje" (null = hoje)

export async function pageProfessorHome() {
  stopTick();
  const hoje = hojeISO(), sel = dia || hoje;
  let aulas, chamadas = {};
  try {
    aulas = await api.minhasAulasHoje('PROFESSOR', sel === hoje ? undefined : sel);
    await Promise.all(aulas.filter(a => a.status === 'CHAMADA_ABERTA').map(async a => { chamadas[a.id] = await api.chamada(a.id).catch(() => null); }));
  } catch (e) { layout('Aulas de hoje', todayBR(), errBox(e)); return; }

  const cards = aulas.map(a => {
    const c = chamadas[a.id];
    const aberta = a.status === 'CHAMADA_ABERTA';
    return `<div class="card"><div class="row between"><div><div class="title">${esc(a.disciplinaNome)}</div>
      <div class="muted">${fmtHM(a.horaInicio)}–${fmtHM(a.horaFim)}${a.sala ? ' · ' + esc(a.sala) : ''} · Turma ${esc(a.turmaCodigo)}${a.tipo !== 'REGULAR' ? ' · ' + lbl('AulaTipo', a.tipo) : ''}</div></div>
      <span class="badge ${aberta ? 'b-p' : a.status === 'CANCELADA' ? 'b-f' : 'b-m'}">${STATUS_AULA[a.status]}</span></div>
      ${aberta && c ? `<div class="token" aria-label="Código da chamada">${esc(c.codigo)}</div>
        <p class="muted" style="text-align:center" data-exp="${esc(c.expiraEm)}">${restante(c.expiraEm)}</p>` : ''}
      <div class="err" data-err="${a.id}" role="alert"></div>
      <div class="row" style="margin-top:12px">
        ${aberta ? `<button class="btn danger grow" data-close="${a.id}">Fechar chamada</button>`
          : a.status === 'AGENDADA' && sel === hoje ? `<button class="btn grow" data-open="${a.id}">Abrir chamada</button>` : '<span class="grow"></span>'}
        <button class="btn outline" data-go="pauta/${a.id}">Pauta</button></div></div>`;
  }).join('') || `<div class="card muted">Nenhuma aula ${sel === hoje ? 'hoje' : 'neste dia'}.</div>`;

  const titulo = sel === hoje ? 'Aulas de hoje' : 'Aulas do dia';
  const c = layout(titulo, sel === hoje ? todayBR() : fmtDate(sel), `
    <div class="toolbar"><div class="row"><button class="btn sm outline" data-dia="-1" aria-label="Dia anterior">←</button>
      <input type="date" id="dia" value="${sel}" style="height:40px;width:auto"><button class="btn sm outline" data-dia="1" aria-label="Próximo dia">→</button>
      ${sel !== hoje ? '<button class="btn sm" data-dia="0">Hoje</button>' : ''}</div>
      <button class="btn sm outline" data-go="turmas">Minhas turmas</button></div>
    <div class="grid cols">${cards}</div>`);
  const mudar = v => { dia = v && v !== hoje ? v : null; pageProfessorHome(); };
  c.querySelector('#dia').onchange = ev => mudar(ev.target.value);
  c.querySelectorAll('[data-dia]').forEach(b => b.onclick = () => mudar(b.dataset.dia === '0' ? null : somarDias(sel, Number(b.dataset.dia))));
  const run = (btn, id, fn) => async () => {
    btn.disabled = true;
    try { await fn(id); pageProfessorHome(); }
    catch (e) { $app.querySelector(`[data-err="${id}"]`).textContent = msgErro(e); btn.disabled = false; }
  };
  $app.querySelectorAll('[data-open]').forEach(b => b.onclick = async () => {
    const v = await pedirDuracao('Abrir chamada', 'Abrir');
    if (v) run(b, b.dataset.open, id => api.abrirChamada(id, v.duracaoMinutos))();
  });
  $app.querySelectorAll('[data-close]').forEach(b => b.onclick = () => {
    if (confirm('Fechar a chamada? Alunos sem registro receberão falta.')) run(b, b.dataset.close, id => api.encerrarChamada(id))();
  });
  let n = 0;
  if (aulas.some(a => a.status === 'CHAMADA_ABERTA')) state.tick = setInterval(() => {
    $app.querySelectorAll('[data-exp]').forEach(el => { el.textContent = restante(el.dataset.exp); });
    if (++n % (POLL_MS / 1000) === 0 && location.hash.slice(1) === '' && !document.querySelector('.modal-bg')) pageProfessorHome();
  }, 1000);
}

const filtroTurmas = {};
// GET /professores/{id}/turmas (o próprio professor), com filtro por período e situação
export async function pageMinhasTurmas() {
  stopTick();
  const prof = state.me.professor;
  let d, periodos;
  try {
    [d, periodos] = await Promise.all([api.professores.turmas(prof.id, filtroTurmas), opcoesApi(api.periodos.listar, p => `${p.nome} · ${lbl('PeriodoSituacao', p.situacao)}`)]);
  } catch (e) { layout('Minhas turmas', '', errBox(e)); return; }
  const sel = (opts, v) => opts.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const cards = itens(d).map(t => `<div class="card click" data-go="turma/${t.id}"><div class="row between"><div class="title">${esc(t.disciplina?.nome)}</div>${tagSit('TurmaSituacao', t.situacao)}</div>
    <div class="muted">Turma ${esc(t.codigo)} · ${esc(t.periodoLetivo?.nome || '')} · ${t.vagasOcupadas}/${t.vagas} matriculados</div>
    <div class="muted" style="margin-top:4px">${(t.horarios || []).map(horario).join(' · ') || 'Sem horários'}</div></div>`).join('')
    || '<div class="card muted">Nenhuma turma encontrada.</div>';
  const c = layout('Minhas turmas', `${prof.departamento || ''}`, `
    <div class="card filtros"><div><label for="fp">Período letivo</label><select id="fp"><option value="">Todos</option>${sel(periodos, filtroTurmas.periodoLetivoId)}</select></div>
      <div><label for="fs">Situação</label><select id="fs"><option value="">Todas</option>${sel(opcoesDe('TurmaSituacao'), filtroTurmas.situacao)}</select></div></div>
    <div class="grid cols">${cards}</div>`);
  c.querySelector('#fp').onchange = ev => { filtroTurmas.periodoLetivoId = ev.target.value; pageMinhasTurmas(); };
  c.querySelector('#fs').onchange = ev => { filtroTurmas.situacao = ev.target.value; pageMinhasTurmas(); };
  c.querySelectorAll('.card.click').forEach(el => el.onclick = () => go(el.dataset.go));
}
