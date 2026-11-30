// Turma (professor e admin) e Matrícula: aulas, matriculados, frequência, avaliações/notas, diário, horários e relatórios.
import { api } from '../api.js';
import { stopTick, errBox, go } from '../utils.js';
import { layout, VOLTAR } from '../ui/layout.js';
import { badge } from '../format.js';
import {
  esc, fmtDate, fmtHM, fmtDateTime, fmtPct, num, lbl, tag, tagSit, tabela, paginacao, acao, acoes, bind, executar, formModal, mostrar,
  opcoesDe, opcoesApi, toast, abas, filtrosHtml, ligarFiltros, botoesExportar, ligarExportar, horario, itens, hojeISO, irPara
} from '../ui/kit.js';

const filtrosAulas = {}; // filtros da aba Aulas por turma (mantidos ao navegar)

const ABAS = [['aulas', 'Aulas'], ['matriculados', 'Matriculados'], ['frequencia', 'Frequência'], ['notas', 'Avaliações e notas'], ['diario', 'Diário de classe'], ['horarios', 'Horários']];

export async function pageTurma(arg, { admin = false } = {}) {
  stopTick();
  const [id, abaArg, pagina] = (arg || '').split('/');
  const aba = ABAS.some(([k]) => k === abaArg) ? abaArg : 'aulas';
  const base = admin ? `admin/turmas/${id}` : `turma/${id}`;
  let t;
  try { t = await api.turmas.obter(id); } catch (e) { layout('Turma', '', errBox(e), VOLTAR); return; }
  const recarregar = () => pageTurma(arg, { admin });
  const nomeArq = tipo => `${tipo}-${t.disciplina?.codigo || 'turma'}-${t.codigo}`.replace(/[^\w.-]+/g, '_');

  const sub = `${t.disciplina?.nome || ''} · Turma ${t.codigo} · ${t.periodoLetivo?.nome || ''}`;
  const topo = `<div class="card"><div class="row between"><div class="kv grow">
      <div><span>Professor</span><b>${esc(t.professor?.nome || '—')}</b></div>
      <div><span>Vagas</span><b>${t.vagasOcupadas}/${t.vagas}</b></div>
      <div><span>Situação</span><b>${tagSit('TurmaSituacao', t.situacao)}</b></div>
      <div><span>Horários</span><b>${(t.horarios || []).map(horario).join('<br>') || '—'}</b></div></div></div>
    <div class="acts" style="margin-top:12px">
      ${admin ? '<button class="btn sm outline" data-act="editarTurma">Editar</button>' : ''}
      ${admin && t.situacao === 'ABERTA' ? '<button class="btn sm" data-act="iniciar">Iniciar turma</button>' : ''}
      ${admin && t.situacao !== 'CANCELADA' && t.situacao !== 'ENCERRADA' ? '<button class="btn sm outline" data-act="gerar">Gerar aulas</button>' : ''}
      ${t.situacao === 'EM_ANDAMENTO' ? '<button class="btn sm danger" data-act="encerrar">Encerrar turma</button>' : ''}
      ${admin && t.situacao === 'ENCERRADA' ? '<button class="btn sm outline" data-act="reabrir">Reabrir turma</button>' : ''}
      ${admin && (t.situacao === 'ABERTA' || t.situacao === 'EM_ANDAMENTO') ? '<button class="btn sm danger" data-act="cancelarTurma">Cancelar turma</button>' : ''}
    </div></div>${abas(ABAS, aba, base)}`;

  let corpo = '', depois = () => {};
  try {
    const r = await ABA[aba]({ t, id, admin, base, pagina: Number(pagina) || 0, recarregar, nomeArq });
    corpo = r.html; depois = r.depois || depois;
  } catch (e) { corpo = errBox(e); }
  const c = layout('Turma ' + t.codigo, sub, topo + corpo, admin ? 'admin/turmas' : 'turmas');

  bind(c, {
    editarTurma: async () => {
      const profs = await opcoesApi(api.professores.listar, p => `${p.nome} (${p.registro})`, { status: true });
      if (await formModal({ titulo: 'Editar turma', campos: [
        { name: 'professorId', label: 'Professor', type: 'select', options: profs, value: t.professor?.id, required: true },
        { name: 'codigo', label: 'Código', max: 10, value: t.codigo, required: true },
        { name: 'vagas', label: 'Vagas', type: 'number', min: 1, value: t.vagas, required: true }],
        onSubmit: v => api.turmas.editar(id, v) })) { toast('Turma atualizada.'); recarregar(); }
    },
    iniciar: () => executar(() => api.iniciarTurma(id), { confirmar: 'Iniciar a turma? As aulas passam a poder ter chamada.', ok: 'Turma iniciada.', recarregar }),
    gerar: () => executar(() => api.gerarAulas(id), {
      confirmar: 'Gerar/sincronizar as aulas a partir dos horários e do calendário do período?',
      recarregar: r => { mostrarGeracao(r); recarregar(); }
    }),
    encerrar: async () => {
      const r = await formModal({
        titulo: 'Encerrar turma', botao: 'Encerrar',
        antes: '<p class="muted" style="margin-top:8px">Calcula média e frequência finais e define aprovados e reprovados. Todas as aulas precisam estar encerradas ou canceladas.</p>',
        campos: admin ? [{ name: 'forcar', label: 'Forçar encerramento mesmo com aulas pendentes', type: 'checkbox', full: true }] : [],
        onSubmit: v => api.encerrarTurma(id, v.forcar)
      });
      if (r) { mostrarFechamento(r); recarregar(); }
    },
    reabrir: async () => {
      if (await formModal({ titulo: 'Reabrir turma', botao: 'Reabrir', campos: [{ name: 'motivo', label: 'Motivo', type: 'textarea', max: 300, required: true }],
        onSubmit: v => api.reabrirTurma(id, v.motivo) })) { toast('Turma reaberta.'); recarregar(); }
    },
    cancelarTurma: () => executar(() => api.turmas.cancelar(id), { confirmar: 'Cancelar a turma? Esta ação não pode ser desfeita.', ok: 'Turma cancelada.', recarregar })
  });
  depois(c);
}

function mostrarGeracao(r) {
  mostrar('Aulas geradas', `<div class="stats">
    <div class="card stat"><b>${r.criadas}</b><span>Criadas</span></div><div class="card stat"><b>${r.atualizadas}</b><span>Atualizadas</span></div>
    <div class="card stat"><b>${r.ignoradas}</b><span>Já existiam</span></div><div class="card stat"><b>${r.puladasPorDiaNaoLetivo}</b><span>Dias não letivos</span></div>
    <div class="card stat f"><b>${r.removidas}</b><span>Removidas</span></div><div class="card stat f"><b>${r.canceladas}</b><span>Canceladas</span></div></div>`);
}

function mostrarFechamento(r) {
  mostrar('Turma encerrada', `<p class="muted">Encerrada em ${fmtDateTime(r.encerradaEm)}</p>
    <div class="stats" style="margin:12px 0"><div class="card stat"><b>${r.aprovados}</b><span>Aprovados</span></div>
    <div class="card stat f"><b>${r.reprovadosNota}</b><span>Reprovados por nota</span></div>
    <div class="card stat f"><b>${r.reprovadosFalta}</b><span>Reprovados por falta</span></div></div>
    ${tabela(['Aluno', 'Média final', 'Frequência final', 'Situação'], (r.resultados || []).map(a => `<tr><td>${esc(a.estudante?.nome)}</td>
      <td>${num(a.mediaFinal)}</td><td>${fmtPct(a.frequenciaFinal)}</td><td>${tagSit('MatriculaSituacao', a.situacao)}</td></tr>`))}`, true);
}

// ---------- Abas ----------
const ABA = {
  async aulas({ t, id, admin, base, pagina, recarregar }) {
    const f = filtrosAulas[id] || {};
    const campos = [
      { name: 'de', label: 'De', type: 'date' }, { name: 'ate', label: 'Até', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: opcoesDe('AulaStatus'), vazio: 'Todos' },
      { name: 'tipo', label: 'Tipo', type: 'select', options: opcoesDe('AulaTipo'), vazio: 'Todos' }];
    const d = await api.aulas({ turmaId: id, ...f, page: pagina, size: 50, sort: 'data,asc' });
    const rota = admin ? 'admin/aulas/' : 'pauta/';
    const linhas = itens(d).map(a => `<tr class="click" data-href="${rota}${a.id}"><td>${fmtDate(a.data)}</td><td>${fmtHM(a.horaInicio)}–${fmtHM(a.horaFim)}</td>
      <td>${lbl('AulaTipo', a.tipo)}</td><td>${tagSit('AulaStatus', a.status)}</td><td>${esc(a.conteudo || a.motivoCancelamento || '')}</td>
      <td>${acoes(acao('pauta', a.id, 'Pauta'), a.status === 'AGENDADA' ? acao('cancelarAula', a.id, 'Cancelar', 'danger') : '')}</td></tr>`);
    return {
      html: `<div class="toolbar"><span class="muted">Aulas da turma</span>${t.situacao !== 'CANCELADA' && t.situacao !== 'ENCERRADA' ? '<button class="btn sm" data-act="novaAula">Nova aula de reposição/extra</button>' : ''}</div>
        ${filtrosHtml(campos, f)}${tabela(['Data', 'Horário', 'Tipo', 'Status', 'Conteúdo', ''], linhas, 'Nenhuma aula. Use "Gerar aulas" a partir dos horários.')}${paginacao(d)}`,
      depois: c => {
        ligarFiltros(c, campos, v => { filtrosAulas[id] = v; irPara(`${base}/aulas`, recarregar); });
        c.querySelectorAll('[data-page]').forEach(b => b.onclick = () => go(`${base}/aulas/${b.dataset.page}`));
        c.querySelectorAll('tr[data-href]').forEach(r => r.onclick = () => go(r.dataset.href));
        bind(c, {
          pauta: aid => go(rota + aid),
          cancelarAula: async aid => {
            if (await formModal({ titulo: 'Cancelar aula', botao: 'Cancelar aula', campos: [{ name: 'motivo', label: 'Motivo', type: 'textarea', max: 300, required: true }],
              onSubmit: v => api.cancelarAula(aid, v.motivo) })) { toast('Aula cancelada.'); recarregar(); }
          },
          novaAula: async () => {
            const r = await formModal({ titulo: 'Nova aula', campos: [
              { name: 'tipo', label: 'Tipo', type: 'select', options: [['REPOSICAO', 'Reposição'], ['EXTRA', 'Extra']], required: true, value: 'REPOSICAO' },
              { name: 'data', label: 'Data', type: 'date', required: true, value: hojeISO() },
              { name: 'horaInicio', label: 'Início', type: 'time', required: true }, { name: 'horaFim', label: 'Fim', type: 'time', required: true },
              { name: 'sala', label: 'Sala', max: 50 }, { name: 'conteudo', label: 'Conteúdo', type: 'textarea', max: 1000 }],
              onSubmit: v => api.criarAulaExtra({ turmaId: id, ...v }) });
            if (r) { toast('Aula criada.'); recarregar(); }
          }
        });
      }
    };
  },

  async matriculados({ id, admin, recarregar }) {
    const d = await api.matriculasDaTurma(id);
    const lista = itens(d).sort((a, b) => a.estudante.nome.localeCompare(b.estudante.nome, 'pt-BR'));
    const rotaM = admin ? 'admin/matriculas/' : 'matricula/';
    const linhas = lista.map(m => `<tr class="click" data-href="${rotaM}${m.id}"><td>${esc(m.estudante.nome)}<div class="muted">${esc(m.estudante.registroAcademico || '')}</div></td>
      <td>${tagSit('MatriculaSituacao', m.situacao)}${m.extracurricular ? ' ' + tag('Extracurricular') : ''}</td><td>${num(m.mediaFinal)}</td><td>${fmtPct(m.frequenciaFinal)}</td>
      <td>${fmtDateTime(m.matriculadaEm)}</td><td>${admin ? acoesMatricula(m) : ''}</td></tr>`);
    return {
      html: `<div class="toolbar"><span class="muted">${lista.filter(m => m.situacao === 'ATIVA').length} matriculado(s) ativo(s)</span>${admin ? '<button class="btn sm" data-act="matricular">Matricular estudante</button>' : ''}</div>
        ${tabela(['Aluno', 'Situação', 'Média final', 'Frequência final', 'Matriculado em', ''], linhas, 'Nenhum aluno matriculado.')}`,
      depois: c => {
        c.querySelectorAll('tr[data-href]').forEach(r => r.onclick = () => go(r.dataset.href));
        bind(c, {
          ...handlersMatricula(recarregar),
          matricular: async () => {
            const est = await opcoesApi(api.estudantes.listar, e => `${e.nome} (${e.registroAcademico || '—'})`, { status: true });
            if (await formModal({ titulo: 'Matricular estudante', campos: [
              { name: 'estudanteId', label: 'Estudante', type: 'select', options: est, required: true },
              { name: 'extracurricular', label: 'Extracurricular (disciplina fora da matriz do curso)', type: 'checkbox', full: true }],
              onSubmit: v => api.matricular({ turmaId: id, ...v }) })) { toast('Estudante matriculado.'); recarregar(); }
          }
        });
      }
    };
  },

  async frequencia({ id, admin }) {
    const f = await api.frequenciaTurma(id);
    const rotaM = admin ? 'admin/matriculas/' : 'matricula/';
    const linhas = [...f.alunos].sort((a, b) => a.estudante.nome.localeCompare(b.estudante.nome, 'pt-BR')).map(a => {
      const r = a.frequencia;
      return `<tr class="click" data-href="${rotaM}${a.matriculaId}"><td>${esc(a.estudante.nome)}<div class="muted">${esc(a.estudante.registroAcademico || '')}</div></td>
        <td>${r.aulasPresentes}/${r.totalAulas} aulas</td><td>${fmtPct(r.frequenciaParcial)}<div class="bar"><i style="width:${Math.min(100, Number(r.frequenciaParcial) || 0)}%"></i></div></td>
        <td>${fmtPct(r.frequenciaMaximaAtingivel)}</td><td>${r.minutosDeFalta} min</td><td>${r.emRisco ? tag('Em risco', 'f') : tag('Regular', 'p')}</td></tr>`;
    });
    return {
      html: `<div class="stats"><div class="card stat"><b>${f.cargaHorariaHoras} h</b><span>Carga horária</span></div>
        <div class="card stat"><b>${fmtPct(f.frequenciaMinima)}</b><span>Frequência mínima</span></div>
        <div class="card stat"><b>${f.aulasEncerradas}</b><span>Aulas encerradas</span></div>
        <div class="card stat f"><b>${f.alunos.filter(a => a.frequencia.emRisco).length}</b><span>Em risco</span></div></div>
        <h2 class="sec">Frequência dos matriculados</h2>${tabela(['Aluno', 'Presenças', 'Frequência', 'Máx. atingível', 'Faltas', ''], linhas, 'Nenhum aluno.')}`,
      depois: c => c.querySelectorAll('tr[data-href]').forEach(r => r.onclick = () => go(r.dataset.href))
    };
  },

  async notas({ t, id, recarregar, nomeArq }) {
    const [avs, pauta] = await Promise.all([api.avaliacoes(id), api.pautaNotas(id)]);
    const soma = avs.reduce((s, a) => s + Number(a.peso || 0), 0);
    const aberta = t.situacao !== 'ENCERRADA' && t.situacao !== 'CANCELADA';
    const linhasAv = avs.map(a => `<tr><td><b>${esc(a.nome)}</b><div class="muted">${esc(a.descricao || '')}</div></td><td>${lbl('TipoAvaliacao', a.tipo)}</td>
      <td>${num(a.peso)}%</td><td>${num(a.notaMaxima)}</td><td>${fmtDate(a.data) || '—'}</td><td>${a.notasLancadas}/${a.totalMatriculas}</td>
      <td>${acoes(acao('lancarNotas', a.id, 'Notas', ''), aberta ? acao('editarAv', a.id, 'Editar') : '', aberta ? acao('excluirAv', a.id, 'Excluir', 'danger') : '')}</td></tr>`);
    const cols = pauta.avaliacoes || [];
    const linhasP = (pauta.alunos || []).map(l => `<tr><td>${esc(l.estudante?.nome)}</td>${l.notas.map(n => `<td>${num(n)}</td>`).join('')}
      <td>${num(l.mediaParcial)}</td><td><b>${num(l.mediaFinal)}</b></td></tr>`);
    return {
      html: `<div class="toolbar"><span class="muted">Soma dos pesos: ${num(soma)}% de 100%</span>${aberta ? '<button class="btn sm" data-act="novaAv">Nova avaliação</button>' : ''}</div>
        ${tabela(['Avaliação', 'Tipo', 'Peso', 'Nota máx.', 'Data', 'Lançadas', ''], linhasAv, 'Nenhuma avaliação cadastrada.')}
        <div class="toolbar" style="margin-top:20px"><h2 class="sec" style="margin:0">Notas da turma</h2>${botoesExportar('pauta')}</div>
        ${tabela(['Aluno', ...cols.map(a => `${esc(a.nome)}<div class="muted">peso ${num(a.peso)}%</div>`), 'Média parcial', 'Média final'], linhasP, 'Nenhum aluno.')}`,
      depois: c => {
        ligarExportar(c, { pauta: (fmt, ext) => api.exportarPauta(id, fmt, `${nomeArq('notas')}.${ext}`) });
        const formAv = (a = {}) => [
          { name: 'nome', label: 'Nome', max: 100, required: true, value: a.nome },
          { name: 'tipo', label: 'Tipo', type: 'select', options: opcoesDe('TipoAvaliacao'), required: true, value: a.tipo },
          { name: 'peso', label: 'Peso (% da média final)', type: 'number', step: '0.01', min: 0.01, max: 100, required: true, value: a.peso },
          { name: 'notaMaxima', label: 'Nota máxima', type: 'number', step: '0.01', min: 0.01, value: a.notaMaxima, help: 'Em branco = 10,00' },
          { name: 'data', label: 'Data', type: 'date', value: a.data },
          { name: 'descricao', label: 'Descrição', type: 'textarea', max: 300, value: a.descricao }];
        bind(c, {
          novaAv: async () => { if (await formModal({ titulo: 'Nova avaliação', campos: formAv(), onSubmit: v => api.criarAvaliacao(id, v) })) { toast('Avaliação criada.'); recarregar(); } },
          editarAv: async aid => {
            const a = await api.avaliacao(aid);
            if (await formModal({ titulo: 'Editar avaliação', campos: formAv(a), onSubmit: v => api.editarAvaliacao(aid, v) })) { toast('Avaliação atualizada.'); recarregar(); }
          },
          excluirAv: aid => executar(() => api.excluirAvaliacao(aid), { confirmar: 'Excluir esta avaliação?', ok: 'Avaliação excluída.', recarregar }),
          lancarNotas: async aid => {
            const a = avs.find(x => x.id === aid);
            const [notas, mats] = await Promise.all([api.notasAvaliacao(aid), api.matriculasDaTurma(id)]);
            const porMat = new Map(notas.map(n => [n.matriculaId, n]));
            const alunos = itens(mats).filter(m => m.situacao === 'ATIVA' || porMat.has(m.id)).sort((x, y) => x.estudante.nome.localeCompare(y.estudante.nome, 'pt-BR'));
            const tab = tabela(['Aluno', `Nota (0 a ${num(a.notaMaxima)})`, 'Lançada em'], alunos.map(m => {
              const n = porMat.get(m.id);
              return `<tr><td>${esc(m.estudante.nome)}</td><td><input type="number" step="0.01" min="0" max="${a.notaMaxima}" name="n_${m.id}" value="${n ? n.valor : ''}" data-orig="${n ? n.valor : ''}" ${aberta ? '' : 'disabled'}></td>
                <td class="muted">${n ? fmtDateTime(n.lancadaEm) + (n.lancadaPor ? ' · ' + esc(n.lancadaPor) : '') : '—'}</td></tr>`;
            }), 'Nenhum aluno.');
            const ok = await formModal({
              titulo: `Notas — ${a.nome}`, largo: true, botao: 'Salvar notas', campos: [{ type: 'html', html: tab }],
              onSubmit: async () => {
                if (!aberta) return true;
                const form = document.querySelector('.modal form');
                const novas = [], alteradas = [];
                alunos.forEach(m => {
                  const el = form.elements['n_' + m.id], v = el.value.trim();
                  if (v === '' || v === el.dataset.orig || Number(v) === Number(el.dataset.orig)) return;
                  const n = porMat.get(m.id);
                  if (n) alteradas.push([n.id, Number(v)]); else novas.push({ matriculaId: m.id, valor: Number(v) });
                });
                if (!novas.length && !alteradas.length) throw new Error('Nenhuma nota alterada.');
                if (novas.length) await api.lancarNotas(aid, novas);                     // PUT /avaliacoes/{id}/notas
                for (const [nid, v] of alteradas) await api.editarNota(nid, v);           // PATCH /notas/{id}
                return true;
              }
            });
            if (ok && aberta) { toast('Notas salvas.'); recarregar(); }
          }
        });
      }
    };
  },

  async diario({ id, nomeArq }) {
    const d = await api.diario(id);
    const linhas = (d.alunos || []).map(l => `<tr><td>${esc(l.estudante?.nome)}<div class="muted">${tagSit('MatriculaSituacao', l.situacao)}</div></td>
      ${l.marcas.map(m => `<td><span class="mk" style="color:${m === 'F' ? 'var(--danger)' : m === 'J' ? 'var(--warning)' : 'var(--primary)'}">${m || '·'}</span></td>`).join('')}
      <td>${l.minutosPresentes} min</td><td>${l.minutosDeFalta} min</td><td>${fmtPct(l.frequenciaParcial)}</td></tr>`);
    const conteudos = (d.aulas || []).filter(a => a.conteudo).map(a => `<tr><td>${fmtDate(a.data)}</td><td>${esc(a.conteudo)}</td></tr>`);
    return {
      html: `<div class="toolbar"><span class="muted">P = Presente · F = Falta · J = Justificada · · = sem registro</span>${botoesExportar('diario')}</div>
        ${tabela(['Aluno', ...(d.aulas || []).map(a => `${fmtDate(a.data).slice(0, 5)}<div class="muted">${a.status === 'CANCELADA' ? 'cancelada' : fmtHM(a.horaInicio)}</div>`), 'Presente', 'Faltas', 'Freq.'], linhas, 'Nenhum aluno.')}
        <h2 class="sec">Conteúdos ministrados</h2>${tabela(['Data', 'Conteúdo'], conteudos, 'Nenhum conteúdo registrado.')}`,
      depois: c => ligarExportar(c, { diario: (fmt, ext) => api.exportarDiario(id, fmt, `${nomeArq('diario')}.${ext}`) })
    };
  },

  async horarios({ t, id, admin, recarregar }) {
    const hs = await api.horarios(id);
    const linhas = hs.map(h => `<tr><td>${lbl('DiaSemana', h.diaSemana)}</td><td>${fmtHM(h.horaInicio)}–${fmtHM(h.horaFim)}</td><td>${h.duracaoMinutos} min</td>
      <td>${esc(h.sala || '—')}</td><td>${admin ? acoes(acao('editarH', h.id, 'Editar'), acao('removerH', h.id, 'Remover', 'danger')) : ''}</td></tr>`);
    const formH = (h = {}) => [
      { name: 'diaSemana', label: 'Dia da semana', type: 'select', options: opcoesDe('DiaSemana'), required: true, value: h.diaSemana },
      { name: 'horaInicio', label: 'Início', type: 'time', required: true, value: fmtHM(h.horaInicio) },
      { name: 'horaFim', label: 'Fim', type: 'time', required: true, value: fmtHM(h.horaFim) },
      { name: 'sala', label: 'Sala', max: 50, value: h.sala }];
    return {
      html: `<div class="toolbar"><span class="muted">Depois de alterar horários, use "Gerar aulas" para sincronizar as aulas.</span>
        ${admin && t.situacao !== 'CANCELADA' && t.situacao !== 'ENCERRADA' ? '<button class="btn sm" data-act="novoH">Novo horário</button>' : ''}</div>
        ${tabela(['Dia', 'Horário', 'Duração', 'Sala', ''], linhas, 'Nenhum horário cadastrado.')}`,
      depois: c => bind(c, {
        novoH: async () => { if (await formModal({ titulo: 'Novo horário', campos: formH(), onSubmit: v => api.addHorario(id, v) })) { toast('Horário adicionado.'); recarregar(); } },
        editarH: async hid => { if (await formModal({ titulo: 'Editar horário', campos: formH(hs.find(h => h.id === hid)), onSubmit: v => api.editarHorario(hid, v) })) { toast('Horário atualizado.'); recarregar(); } },
        removerH: hid => executar(() => api.removerHorario(hid), { confirmar: 'Remover este horário?', ok: 'Horário removido.', recarregar })
      })
    };
  }
};

// ---------- Ações de matrícula (admin) ----------
export const acoesMatricula = m => acoes(
  m.situacao === 'ATIVA' ? acao('trancar', m.id, 'Trancar') : '',
  m.situacao === 'TRANCADA' ? acao('destrancar', m.id, 'Destrancar') : '',
  m.situacao === 'ATIVA' || m.situacao === 'TRANCADA' ? acao('cancelarMat', m.id, 'Cancelar', 'danger') : '');
export const handlersMatricula = recarregar => ({
  trancar: mid => executar(() => api.trancarMatricula(mid), { confirmar: 'Trancar esta matrícula?', ok: 'Matrícula trancada.', recarregar }),
  destrancar: mid => executar(() => api.destrancarMatricula(mid), { ok: 'Matrícula destrancada.', recarregar }),
  cancelarMat: mid => executar(() => api.cancelarMatricula(mid), { confirmar: 'Cancelar esta matrícula?', ok: 'Matrícula cancelada.', recarregar })
});

// ---------- Matrícula: frequência e notas de um aluno em uma turma ----------
export async function pageMatricula(id, { admin = false } = {}) {
  stopTick();
  let m, f, n;
  try { [m, f, n] = await Promise.all([api.matriculas.obter(id), api.frequenciaMatricula(id), api.notasMatricula(id)]); }
  catch (e) { layout('Matrícula', '', errBox(e), VOLTAR); return; }
  const r = f.resumo;
  const faltas = f.aulas.filter(a => a.situacao === 'AUSENTE').length;
  const linhasF = [...f.aulas].reverse().map(a => `<tr><td>${fmtDate(a.data)}</td><td>${fmtHM(a.horaInicio)}</td>
    <td>${a.registradaEm ? fmtDateTime(a.registradaEm) : (a.situacao === 'AUSENTE' ? 'Sem registro de presença' : '—')}</td>
    <td>${a.situacao ? badge(a.situacao, a.origem) : `<span class="muted">${lbl('AulaStatus', a.statusAula)}</span>`}${a.justificativa ? `<div class="muted">${esc(a.justificativa)}</div>` : ''}</td></tr>`);
  const linhasN = (n.avaliacoes || []).map(a => `<tr><td>${esc(a.nome)}</td><td>${lbl('TipoAvaliacao', a.tipo)}</td><td>${fmtDate(a.data) || '—'}</td>
    <td>${num(a.peso)}%</td><td>${a.valor == null ? '<span class="muted">Não lançada</span>' : `${num(a.valor)} / ${num(a.notaMaxima)}`}</td></tr>`);
  const c = layout(m.estudante.nome, `${m.turma.disciplinaNome} · Turma ${m.turma.codigo} · ${m.turma.periodoLetivoNome || ''}`, `
    <div class="card"><div class="kv">
      <div><span>Situação</span><b>${tagSit('MatriculaSituacao', m.situacao)}${m.extracurricular ? ' ' + tag('Extracurricular') : ''}</b></div>
      <div><span>RA</span><b>${esc(m.estudante.registroAcademico || '—')}</b></div>
      <div><span>Matriculado em</span><b>${fmtDateTime(m.matriculadaEm)}</b></div>
      ${m.trancadaEm ? `<div><span>Trancada em</span><b>${fmtDateTime(m.trancadaEm)}</b></div>` : ''}
      ${m.canceladaEm ? `<div><span>Cancelada em</span><b>${fmtDateTime(m.canceladaEm)}${m.motivoCancelamento ? ' · ' + esc(m.motivoCancelamento) : ''}</b></div>` : ''}
      <div><span>Média final</span><b>${num(m.mediaFinal)}</b></div><div><span>Frequência final</span><b>${fmtPct(m.frequenciaFinal)}</b></div></div>
      <div class="acts" style="margin-top:12px">${admin ? acoesMatricula(m) : ''}<button class="btn sm outline" data-act="turma">Ver turma</button></div></div>
    <h2 class="sec">Frequência</h2>
    <div class="stats"><div class="card stat"><b>${fmtPct(r.frequenciaParcial)}</b><span>Frequência</span></div>
      <div class="card stat"><b>${r.aulasPresentes}/${r.totalAulas}</b><span>Aulas</span></div>
      <div class="card stat f"><b>${faltas}</b><span>Faltas</span></div>
      <div class="card stat"><b>${fmtPct(r.frequenciaMaximaAtingivel)}</b><span>Máx. atingível</span></div></div>
    ${r.emRisco ? '<div class="card err-card" style="margin-top:12px"><b>Frequência em risco.</b></div>' : ''}
    <h2 class="sec">Notas</h2>
    <div class="stats"><div class="card stat"><b>${num(n.mediaParcial)}</b><span>Média parcial</span></div><div class="card stat"><b>${num(n.mediaFinal)}</b><span>Média final</span></div>
      <div class="card stat"><b>${num(n.somaPesos)}%</b><span>Pesos lançados</span></div></div>
    <div style="margin-top:12px">${tabela(['Avaliação', 'Tipo', 'Data', 'Peso', 'Nota'], linhasN, 'Nenhuma avaliação.')}</div>
    <h2 class="sec">Registros de presença</h2>${tabela(['Dia', 'Hora da aula', 'Registro de presença', 'Status'], linhasF, 'Sem aulas registradas.')}`, VOLTAR);
  bind(c, { ...handlersMatricula(() => pageMatricula(id, { admin })), turma: () => go(admin ? `admin/turmas/${m.turma.id}` : `turma/${m.turma.id}`) });
}
