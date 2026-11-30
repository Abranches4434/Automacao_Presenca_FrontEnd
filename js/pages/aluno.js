import { ico } from '../icons.js';
import { api } from '../api.js';
import { $app, esc, state, go, stopTick, errBox } from '../utils.js';
import { POLL_MS } from '../config.js';
import { layout } from '../ui/layout.js';
import { fmtDate, fmtHM, fmtDateTime, fmtPct, badge, STATUS_AULA, todayBR } from '../format.js';
import { lbl, num, tabela, tagSit, opcoesApi, botoesExportar, ligarExportar, filtrosHtml, ligarFiltros, paginacao, itens, opcoesDe, hojeISO, somarDias, irPara, msgErro } from '../ui/kit.js';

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
    catch (e) { err.textContent = msgErro(e); f.querySelector('button').disabled = false; }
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
  let f, n, avs;
  try {
    f = await api.minhaFrequencia(id);
    [n, avs] = await Promise.all([api.minhasNotas(id).catch(() => null), api.avaliacoes(f.turmaId).catch(() => [])]);
  } catch (e) { layout('Disciplina', '', errBox(e), ''); return; }
  const desc = new Map(avs.map(a => [a.id, a.descricao]));
  const linhasN = (n?.avaliacoes || []).map(a => `<tr><td><b>${esc(a.nome)}</b>${desc.get(a.avaliacaoId) ? `<div class="muted">${esc(desc.get(a.avaliacaoId))}</div>` : ''}</td>
    <td>${lbl('TipoAvaliacao', a.tipo)}</td><td>${fmtDate(a.data) || '—'}</td><td>${num(a.peso)}%</td>
    <td>${a.valor == null ? '<span class="muted">Não lançada</span>' : `<b>${num(a.valor)}</b> / ${num(a.notaMaxima)}`}</td></tr>`);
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
    <h2 class="sec">Notas</h2>
    ${n ? `<div class="stats"><div class="card stat"><b>${num(n.mediaParcial)}</b><span>Média parcial</span></div>
      <div class="card stat"><b>${num(n.mediaFinal)}</b><span>Média final</span></div>
      <div class="card stat"><b>${f.situacaoMatricula ? lbl('MatriculaSituacao', f.situacaoMatricula) : '—'}</b><span>Situação</span></div></div>
      <div style="margin-top:12px">${tabela(['Avaliação', 'Tipo', 'Data', 'Peso', 'Nota'], linhasN, 'Nenhuma avaliação cadastrada.')}</div>` : '<div class="card muted">Notas indisponíveis.</div>'}
    <h2 class="sec">Registros</h2><div class="card tw"><table class="tbl"><thead><tr><th>Dia</th><th>Hora da aula</th><th>Registro de presença</th><th>Status</th></tr></thead><tbody>${linhas}</tbody></table></div>`, '');
}

// GET /me/boletim?periodoLetivoId= (sem período = período atual) + exportação PDF/CSV
export async function pageBoletim(periodoId = '') {
  stopTick();
  let b, periodos;
  try { [b, periodos] = await Promise.all([api.meuBoletim(periodoId || undefined), opcoesApi(api.periodos.listar, p => `${p.nome} · ${lbl('PeriodoSituacao', p.situacao)}`)]); }
  catch (e) { layout('Boletim', '', errBox(e)); return; }
  const sel = periodoId || b.periodo?.id || '';
  const linhas = (b.disciplinas || []).map(d => `<tr class="click" data-href="disciplina/${d.matriculaId}"><td><b>${esc(d.disciplinaNome)}</b><div class="muted">${esc(d.disciplinaCodigo)} · Turma ${esc(d.turmaCodigo)}</div></td>
    <td>${(d.notas || []).map(n => `${esc(n.nome)}: <b>${n.valor == null ? '—' : num(n.valor)}</b>`).join('<br>') || '<span class="muted">—</span>'}</td>
    <td>${num(d.mediaParcial)}</td><td><b>${num(d.mediaFinal)}</b></td>
    <td>${fmtPct(d.frequenciaFinal ?? d.frequenciaParcial)}</td><td>${tagSit('MatriculaSituacao', d.situacao)}</td></tr>`);
  const c = layout('Boletim', b.periodo ? `Período letivo ${b.periodo.nome}` : 'Notas e frequência por disciplina', `
    <div class="toolbar"><div style="min-width:240px"><label for="per" style="margin-top:0">Período letivo</label>
      <select id="per"><option value="">Período atual</option>${periodos.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      ${botoesExportar('boletim')}</div>
    ${tabela(['Disciplina', 'Notas', 'Média parcial', 'Média final', 'Frequência', 'Situação'], linhas, 'Nenhuma disciplina neste período.')}`);
  c.querySelector('#per').onchange = ev => go('boletim' + (ev.target.value ? '/' + ev.target.value : ''));
  c.querySelectorAll('tr[data-href]').forEach(r => r.onclick = () => go(r.dataset.href));
  ligarExportar(c, { boletim: (fmt, ext) => api.exportarMeuBoletim(fmt, sel || undefined, `boletim${b.periodo ? '-' + b.periodo.nome : ''}.${ext}`.replace(/[^\w.-]+/g, '_')) });
}

// GET /me/historico: disciplinas cursadas por período, carga horária aprovada e coeficiente de rendimento
export async function pageHistorico() {
  stopTick();
  let h;
  try { h = await api.meuHistorico(); } catch (e) { layout('Histórico', '', errBox(e)); return; }
  layout('Histórico acadêmico', h.estudante ? `${h.estudante.nome} · RA ${h.estudante.registroAcademico || '—'}` : '', `
    <div class="stats"><div class="card stat"><b>${num(h.coeficienteRendimento)}</b><span>Coeficiente de rendimento</span></div>
      <div class="card stat"><b>${h.cargaHorariaAprovada} h</b><span>Carga horária aprovada</span></div></div>
    ${(h.periodos || []).map(p => `<h2 class="sec">${esc(p.nome)} <span class="muted">· início ${fmtDate(p.dataInicio)}</span></h2>
      ${tabela(['Disciplina', 'Carga horária', 'Média final', 'Frequência final', 'Situação'], p.disciplinas.map(d => `<tr><td><b>${esc(d.disciplinaNome)}</b><div class="muted">${esc(d.disciplinaCodigo)}</div></td>
        <td>${d.cargaHoraria} h</td><td>${num(d.mediaFinal)}</td><td>${fmtPct(d.frequenciaFinal)}</td><td>${tagSit('MatriculaSituacao', d.situacao)}</td></tr>`))}`).join('')
      || '<div class="card muted" style="margin-top:12px">Nenhuma disciplina cursada ainda.</div>'}`);
}

// GET /aulas (o backend restringe às turmas do aluno e inclui minhaPresenca)
const filtroAgenda = {};
export async function pageAgenda(pagina = '0') {
  stopTick();
  const f = { de: hojeISO(), ate: somarDias(hojeISO(), 7), ...filtroAgenda };
  const campos = [{ name: 'de', label: 'De', type: 'date' }, { name: 'ate', label: 'Até', type: 'date' },
    { name: 'status', label: 'Status', type: 'select', options: opcoesDe('AulaStatus'), vazio: 'Todos' }];
  let d;
  try { d = await api.aulas({ ...f, page: Number(pagina) || 0, size: 30, sort: 'data,asc' }); }
  catch (e) { layout('Aulas', '', errBox(e)); return; }
  const linhas = itens(d).map(a => {
    const p = a.minhaPresenca;
    return `<tr><td>${fmtDate(a.data)}</td><td>${fmtHM(a.horaInicio)}–${fmtHM(a.horaFim)}</td><td><b>${esc(a.disciplinaNome)}</b><div class="muted">Turma ${esc(a.turmaCodigo)}${a.sala ? ' · ' + esc(a.sala) : ''}${a.tipo !== 'REGULAR' ? ' · ' + lbl('AulaTipo', a.tipo) : ''}</div></td>
      <td>${tagSit('AulaStatus', a.status)}${a.motivoCancelamento ? `<div class="muted">${esc(a.motivoCancelamento)}</div>` : ''}</td>
      <td>${p ? badge(p.situacao) + (p.registradaEm ? `<div class="muted">${fmtDateTime(p.registradaEm)}</div>` : '') : (a.status === 'ENCERRADA' ? 'Sem registro de presença' : '—')}</td></tr>`;
  });
  const c = layout('Aulas', 'Agenda das minhas disciplinas', `${filtrosHtml(campos, f)}
    ${tabela(['Data', 'Horário', 'Disciplina', 'Status', 'Presença'], linhas, 'Nenhuma aula no período.')}${paginacao(d)}`);
  ligarFiltros(c, campos, v => { Object.keys(filtroAgenda).forEach(k => delete filtroAgenda[k]); Object.assign(filtroAgenda, v); irPara('agenda', () => pageAgenda()); });
  c.querySelectorAll('[data-page]').forEach(b => b.onclick = () => go('agenda/' + b.dataset.page));
}
