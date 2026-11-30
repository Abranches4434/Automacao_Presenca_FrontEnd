// Pauta da aula (professor e admin): chamada, conteúdo, cancelamento e lançamento manual de presenças.
import { api } from '../api.js';
import { state, stopTick, errBox, go } from '../utils.js';
import { POLL_MS } from '../config.js';
import { layout, VOLTAR } from '../ui/layout.js';
import { badge } from '../format.js';
import { esc, fmtDate, fmtHM, fmtDateTime, lbl, tagSit, tabela, acao, acoes, bind, executar, formModal, opcoesDe, toast } from '../ui/kit.js';

export const restante = iso => {
  const ms = new Date(iso) - Date.now();
  if (!(ms > 0)) return 'Expirado';
  const s = Math.floor(ms / 1000);
  return `Expira em ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

// Duração opcional da chamada (o backend usa 10 min por padrão)
export const pedirDuracao = async (titulo, botao) => formModal({
  titulo, botao,
  campos: [{ name: 'duracaoMinutos', label: 'Duração da chamada (minutos)', type: 'number', min: 1, help: 'Deixe em branco para usar o padrão (10 minutos).' }],
  onSubmit: v => v
});

const SIT_OPCOES = opcoesDe('PresencaSituacao');

export async function pageAula(aulaId, { admin = false } = {}) {
  stopTick();
  const rota = location.hash;
  let aula, pres, mats, chamada = null;
  try {
    aula = await api.aula(aulaId);
    [pres, mats] = await Promise.all([api.presencasDaAula(aulaId), api.matriculasDaTurma(aula.turmaId)]);
    if (aula.status === 'CHAMADA_ABERTA') chamada = await api.chamada(aulaId).catch(() => null);
  } catch (e) { layout('Pauta', '', errBox(e), VOLTAR); return; }

  const recarregar = () => pageAula(aulaId, { admin });
  const porMat = new Map(pres.map(p => [p.matriculaId, p]));
  const ativas = mats.content.filter(m => m.situacao === 'ATIVA' || porMat.has(m.id));
  const rows = ativas.map(m => ({ m, p: porMat.get(m.id) }))
    .sort((a, b) => a.m.estudante.nome.localeCompare(b.m.estudante.nome, 'pt-BR'));
  const presentes = rows.filter(r => r.p?.situacao === 'PRESENTE').length;
  const justificadas = rows.filter(r => r.p?.situacao === 'JUSTIFICADA').length;
  const editavel = aula.status !== 'CANCELADA';

  const linhas = rows.map(({ m, p }) => `<tr><td>${esc(m.estudante.nome)}<div class="muted">${esc(m.estudante.registroAcademico || '')}</div></td>
    <td>${p?.registradaEm ? fmtDateTime(p.registradaEm) : 'Sem registro de presença'}</td>
    <td>${p ? badge(p.situacao, p.origem) : (aula.status === 'ENCERRADA' ? '<span class="badge b-f">Falta</span>' : '<span class="muted">—</span>')}
      ${p?.origem ? `<div class="muted">${lbl('PresencaOrigem', p.origem)}</div>` : ''}${p?.justificativa ? `<div class="muted">${esc(p.justificativa)}</div>` : ''}</td>
    <td>${editavel ? acoes(acao('editar', m.id, 'Editar')) : ''}</td></tr>`);

  const aberta = aula.status === 'CHAMADA_ABERTA';
  const cardChamada = `<div class="card" style="margin-top:12px"><div class="row between"><h2 class="title">Chamada</h2>${tagSit('AulaStatus', aula.status)}</div>
    ${aberta && chamada ? `<div class="token" aria-label="Código da chamada">${esc(chamada.codigo)}</div><p class="muted" style="text-align:center" data-exp="${esc(chamada.expiraEm)}">${restante(chamada.expiraEm)}</p>` : ''}
    ${aula.status === 'CANCELADA' ? `<p class="muted" style="margin-top:6px">Aula cancelada${aula.motivoCancelamento ? ': ' + esc(aula.motivoCancelamento) : ''}.</p>` : ''}
    <div class="acts" style="margin-top:12px">
      ${aula.status === 'AGENDADA' ? '<button class="btn sm" data-act="abrir">Abrir chamada</button>' : ''}
      ${aberta ? '<button class="btn sm danger" data-act="fechar">Fechar chamada</button>' : ''}
      ${admin && aula.status === 'ENCERRADA' ? '<button class="btn sm outline" data-act="reabrir">Reabrir chamada</button>' : ''}
      ${editavel ? '<button class="btn sm outline" data-act="lote">Lançar presenças</button>' : ''}
      <button class="btn sm outline" data-act="conteudo">Conteúdo ministrado</button>
      ${aula.status === 'AGENDADA' ? '<button class="btn sm danger" data-act="cancelar">Cancelar aula</button>' : ''}
      <button class="btn sm outline" data-act="turma">Ver turma</button>
    </div></div>`;

  const c = layout('Pauta', `${aula.disciplinaNome} · Turma ${aula.turmaCodigo} · ${fmtDate(aula.data)} · ${fmtHM(aula.horaInicio)}–${fmtHM(aula.horaFim)}`, `
    <div class="card"><div class="kv">
      <div><span>Tipo</span><b>${lbl('AulaTipo', aula.tipo)}</b></div><div><span>Sala</span><b>${esc(aula.sala || '—')}</b></div>
      <div><span>Duração</span><b>${aula.duracaoMinutos} min</b></div>
      <div><span>Conteúdo</span><b>${esc(aula.conteudo || '—')}</b></div></div></div>
    ${cardChamada}
    <div class="stats" style="margin-top:12px"><div class="card stat"><b>${presentes}</b><span>Presentes</span></div>
      <div class="card stat f"><b>${rows.length - presentes - justificadas}</b><span>Ausentes</span></div>
      <div class="card stat"><b>${justificadas}</b><span>Justificadas</span></div>
      <div class="card stat"><b>${rows.length}</b><span>Matriculados</span></div></div>
    <h2 class="sec">Alunos</h2>${tabela(['Aluno', 'Registro de presença', 'Status', ''], linhas, 'Nenhum aluno matriculado.')}`, VOLTAR);

  bind(c, {
    abrir: async () => { const v = await pedirDuracao('Abrir chamada', 'Abrir'); if (v) executar(() => api.abrirChamada(aulaId, v.duracaoMinutos), { ok: 'Chamada aberta.', recarregar }); },
    fechar: () => executar(() => api.encerrarChamada(aulaId), { confirmar: 'Fechar a chamada? Alunos sem registro receberão falta.', ok: 'Chamada encerrada.', recarregar }),
    reabrir: async () => { const v = await pedirDuracao('Reabrir chamada', 'Reabrir'); if (v) executar(() => api.reabrirChamada(aulaId, v.duracaoMinutos), { ok: 'Chamada reaberta.', recarregar }); },
    conteudo: async () => {
      if (await formModal({ titulo: 'Conteúdo ministrado', campos: [{ name: 'conteudo', label: 'Conteúdo', type: 'textarea', max: 1000, rows: 6, value: aula.conteudo }],
        onSubmit: v => api.conteudoAula(aulaId, v.conteudo) })) { toast('Conteúdo salvo.'); recarregar(); }
    },
    cancelar: async () => {
      if (await formModal({ titulo: 'Cancelar aula', botao: 'Cancelar aula', antes: '<p class="muted" style="margin-top:8px">Aula cancelada não entra no cálculo de frequência.</p>',
        campos: [{ name: 'motivo', label: 'Motivo', type: 'textarea', max: 300, required: true }],
        onSubmit: v => api.cancelarAula(aulaId, v.motivo) })) { toast('Aula cancelada.'); recarregar(); }
    },
    turma: () => go(admin ? `admin/turmas/${aula.turmaId}` : `turma/${aula.turmaId}`),
    // Edição individual: PATCH /presencas/{id} quando já existe registro; senão lançamento (PUT) só deste aluno.
    editar: async matriculaId => {
      const r = rows.find(x => x.m.id === matriculaId);
      const ok = await formModal({
        titulo: `Presença — ${r.m.estudante.nome}`,
        campos: [{ name: 'situacao', label: 'Situação', type: 'select', options: SIT_OPCOES, value: r.p?.situacao || 'PRESENTE', required: true },
          { name: 'justificativa', label: 'Justificativa', type: 'textarea', max: 500, value: r.p?.justificativa, help: 'Obrigatória para falta justificada.' }],
        onSubmit: v => (r.p ? api.editarPresenca(r.p.id, v.situacao, v.justificativa) : api.lancarPresencas(aulaId, [{ matriculaId, situacao: v.situacao, justificativa: v.justificativa }]))
      });
      if (ok) { toast('Presença atualizada.'); recarregar(); }
    },
    lote: async () => {
      const opc = sel => `<option value="">—</option>${SIT_OPCOES.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${l}</option>`).join('')}`;
      const tab = tabela(['Aluno', 'Situação', 'Justificativa'], rows.map(({ m, p }) => `<tr><td>${esc(m.estudante.nome)}</td>
        <td><select name="s_${m.id}" data-orig="${p?.situacao || ''}">${opc(p?.situacao)}</select></td>
        <td><input name="j_${m.id}" maxlength="500" value="${esc(p?.justificativa || '')}" data-orig="${esc(p?.justificativa || '')}"></td></tr>`), 'Nenhum aluno.');
      const pm = formModal({
        titulo: 'Lançar presenças', largo: true, botao: 'Salvar lançamentos',
        antes: `<p class="muted" style="margin-top:8px">Altere apenas quem precisa. Só as linhas modificadas são enviadas. <button type="button" class="link" data-todos>Marcar todos sem registro como presentes</button></p>`,
        campos: [{ type: 'html', html: tab }],
        onSubmit: () => {
          const form = document.querySelector('.modal form');
          const itens = rows.map(({ m }) => {
            const s = form.elements['s_' + m.id], j = form.elements['j_' + m.id];
            if (!s.value || (s.value === s.dataset.orig && j.value.trim() === j.dataset.orig)) return null;
            return { matriculaId: m.id, situacao: s.value, justificativa: j.value.trim() || null };
          }).filter(Boolean);
          if (!itens.length) throw new Error('Nenhuma alteração para salvar.');
          return api.lancarPresencas(aulaId, itens);
        }
      });
      // o modal já está no DOM: liga o atalho "marcar todos sem registro como presentes"
      document.querySelector('.modal [data-todos]').onclick = () =>
        document.querySelectorAll('.modal select[data-orig=""]').forEach(s => { if (!s.value) s.value = 'PRESENTE'; });
      const ok = await pm;
      if (ok) { toast('Presenças lançadas.'); recarregar(); }
    }
  });

  if (aberta) {
    let n = 0;
    state.tick = setInterval(() => {
      c.querySelectorAll('[data-exp]').forEach(el => { el.textContent = restante(el.dataset.exp); });
      if (++n % (POLL_MS / 1000) === 0 && location.hash === rota && !document.querySelector('.modal-bg')) recarregar();
    }, 1000);
  }
}
