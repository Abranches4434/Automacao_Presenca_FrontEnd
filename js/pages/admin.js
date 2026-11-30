// Painel administrativo (perfil ADMIN): cadastros, oferta, matrículas, aulas, auditoria e manutenção.
import { api } from '../api.js';
import { state, stopTick, errBox, go } from '../utils.js';
import { layout } from '../ui/layout.js';
import {
  esc, fmtDate, fmtHM, fmtDateTime, fmtPct, num, lbl, tag, tagAtivo, tagSit, tabela, paginacao, acao, acoes, bind, executar, formModal, mostrar,
  opcoesDe, opcoesApi, toast, abas, filtrosHtml, ligarFiltros, botoesExportar, ligarExportar, gradeHtml, horario, itens, hojeISO, isoDT, irPara
} from '../ui/kit.js';
import { pageTurma, pageMatricula, acoesMatricula, handlersMatricula } from './turma.js';
import { pageAula } from './aula.js';

const SIM_NAO = [['true', 'Sim'], ['false', 'Não']];
const ATIVOS = [['true', 'Ativos'], ['false', 'Inativos']];
const filtros = {}; // filtros por recurso (mantidos ao navegar)

// Opções carregadas da API para selects
const op = {
  usuarios: q => opcoesApi(api.usuarios.listar, u => `${u.nome} (${u.email})`, { status: true, ...q }),
  cursos: () => opcoesApi(api.cursos.listar, c => `${c.codigo} — ${c.nome}`, { status: true }),
  disciplinas: () => opcoesApi(api.disciplinas.listar, d => `${d.codigo} — ${d.nome}`, { status: true }),
  periodos: () => opcoesApi(api.periodos.listar, p => `${p.nome} · ${lbl('PeriodoSituacao', p.situacao)}`, { status: true }),
  professores: () => opcoesApi(api.professores.listar, p => `${p.nome} (${p.registro})`, { status: true }),
  estudantes: () => opcoesApi(api.estudantes.listar, e => `${e.nome} (${e.registroAcademico || '—'})`, { status: true }),
  turmas: q => opcoesApi(api.turmas.listar, t => `${t.disciplina?.codigo || ''} ${t.codigo} · ${t.disciplina?.nome || ''} · ${t.periodoLetivo?.nome || ''}`, q)
};

// ---------- Configuração de cada recurso ----------
const R = {
  usuarios: {
    titulo: 'Usuários', sub: 'Contas de acesso (alunos e professores são vinculados a um usuário)', novo: 'Novo usuário',
    api: api.usuarios,
    filtros: async () => [{ name: 'q', label: 'Nome ou e-mail' }, { name: 'status', label: 'Status', type: 'select', options: ATIVOS, vazio: 'Todos' },
      { name: 'administrador', label: 'Administrador', type: 'select', options: SIM_NAO, vazio: 'Todos' }],
    cab: ['Nome', 'E-mail', 'Perfil', 'Status'],
    cols: u => [esc(u.nome), esc(u.email), u.administrador ? tag('Administrador', 'p') : '<span class="muted">—</span>', tagAtivo(u.status)],
    form: async u => (u ? [{ name: 'nome', label: 'Nome', max: 100, required: true, value: u.nome }, { name: 'email', label: 'E-mail', type: 'email', max: 150, required: true, value: u.email }]
      : [{ name: 'nome', label: 'Nome', max: 100, required: true }, { name: 'email', label: 'E-mail', type: 'email', max: 150, required: true },
        { name: 'cpf', label: 'CPF', max: 11, required: true, help: '11 dígitos, só números.' },
        { name: 'senha', label: 'Senha inicial', type: 'password', required: true, autocomplete: 'new-password', help: '8 a 72 caracteres, com letra e número.' }]),
    extras: u => [acao('senha', u.id, 'Senha'), acao('resetar', u.id, 'Resetar senha'), acao('desbloquear', u.id, 'Desbloquear')],
    handlers: recarregar => ({
      senha: async id => {
        if (await formModal({ titulo: 'Trocar senha do usuário', antes: '<p class="muted" style="margin-top:8px">Exige a senha atual do usuário. Se ele a esqueceu, use "Resetar senha".</p>',
          campos: [{ name: 'senhaAntiga', label: 'Senha atual', type: 'password', required: true }, { name: 'novaSenha', label: 'Nova senha', type: 'password', required: true, autocomplete: 'new-password' }],
          onSubmit: v => api.usuarios.trocarSenha(id, v.senhaAntiga, v.novaSenha) })) toast('Senha alterada.');
      },
      resetar: id => executar(() => api.usuarios.resetarSenha(id), {
        confirmar: 'Gerar uma senha temporária para este usuário? Ele terá de trocá-la no próximo acesso.',
        recarregar: r => mostrar('Senha temporária gerada', `<p class="muted">Repasse ao usuário por um canal seguro. Ela não será exibida novamente.</p>
          <div class="token" style="letter-spacing:2px;font-size:28px">${esc(r?.senhaTemporaria)}</div>`)
      }),
      desbloquear: id => executar(() => api.usuarios.desbloquear(id), { ok: 'Usuário desbloqueado.', recarregar })
    })
  },

  estudantes: {
    titulo: 'Estudantes', sub: 'Vínculo acadêmico de um usuário com um curso', novo: 'Novo estudante', api: api.estudantes, detalhe: true,
    filtros: async () => [{ name: 'q', label: 'Nome ou RA' }, { name: 'cursoId', label: 'Curso', type: 'select', options: await op.cursos(), vazio: 'Todos' },
      { name: 'situacaoAcademica', label: 'Situação', type: 'select', options: opcoesDe('SituacaoAcademica'), vazio: 'Todas' },
      { name: 'status', label: 'Status', type: 'select', options: ATIVOS, vazio: 'Todos' }],
    cab: ['Nome', 'RA', 'Curso', 'Ingresso', 'Situação', 'Status'],
    cols: e => [esc(e.nome), esc(e.registroAcademico || '—'), esc(e.curso?.nome || ''), fmtDate(e.dataIngresso), tagSit('SituacaoAcademica', e.situacaoAcademica), tagAtivo(e.status)],
    form: async e => [
      ...(e ? [] : [{ name: 'usuarioId', label: 'Usuário', type: 'select', options: await op.usuarios(), required: true, help: 'Crie antes o usuário em "Usuários".' }]),
      { name: 'cursoId', label: 'Curso', type: 'select', options: await op.cursos(), required: true, value: e?.curso?.id },
      { name: 'dataIngresso', label: 'Data de ingresso', type: 'date', required: true, value: e?.dataIngresso || hojeISO() }],
    extras: e => [acao('situacao', e.id, 'Situação')],
    handlers: (recarregar, lista) => ({ situacao: id => mudarSituacao(lista().find(x => x.id === id), recarregar) })
  },

  professores: {
    titulo: 'Professores', sub: 'Vínculo docente de um usuário', novo: 'Novo professor', api: api.professores, detalhe: true,
    filtros: async () => [{ name: 'q', label: 'Nome ou registro' }, { name: 'departamento', label: 'Departamento' }, { name: 'status', label: 'Status', type: 'select', options: ATIVOS, vazio: 'Todos' }],
    cab: ['Nome', 'Registro', 'Departamento', 'Titulação', 'Contratação', 'Status'],
    cols: p => [esc(p.nome), esc(p.registro), esc(p.departamento), lbl('Titulacao', p.titulacao) || '—', fmtDate(p.dataContratacao) || '—', tagAtivo(p.status)],
    form: async p => [
      ...(p ? [] : [{ name: 'usuarioId', label: 'Usuário', type: 'select', options: await op.usuarios(), required: true, help: 'Crie antes o usuário em "Usuários".' }]),
      { name: 'registro', label: 'Registro', max: 20, required: true, value: p?.registro },
      { name: 'departamento', label: 'Departamento', max: 100, required: true, value: p?.departamento },
      { name: 'titulacao', label: 'Titulação', type: 'select', options: opcoesDe('Titulacao'), value: p?.titulacao },
      { name: 'dataContratacao', label: 'Data de contratação', type: 'date', value: p?.dataContratacao }]
  },

  cursos: {
    titulo: 'Cursos', sub: 'Cursos e matriz curricular', novo: 'Novo curso', api: api.cursos, detalhe: true,
    filtros: async () => [{ name: 'q', label: 'Código ou nome' }, { name: 'status', label: 'Status', type: 'select', options: ATIVOS, vazio: 'Todos' }],
    cab: ['Código', 'Nome', 'Semestres', 'Status'],
    cols: c => [esc(c.codigo), `${esc(c.nome)}<div class="muted">${esc(c.descricao || '')}</div>`, c.duracaoSemestres, tagAtivo(c.status)],
    form: async c => [{ name: 'codigo', label: 'Código', max: 20, required: true, value: c?.codigo }, { name: 'nome', label: 'Nome', max: 100, required: true, value: c?.nome },
      { name: 'duracaoSemestres', label: 'Duração (semestres)', type: 'number', min: 1, required: true, value: c?.duracaoSemestres },
      { name: 'descricao', label: 'Descrição', type: 'textarea', max: 200, required: true, value: c?.descricao }]
  },

  disciplinas: {
    titulo: 'Disciplinas', sub: 'Catálogo de disciplinas e pré-requisitos', novo: 'Nova disciplina', api: api.disciplinas, detalhe: true,
    filtros: async () => [{ name: 'q', label: 'Código ou nome' }, { name: 'status', label: 'Status', type: 'select', options: ATIVOS, vazio: 'Todos' }],
    cab: ['Código', 'Nome', 'Carga horária', 'Status'],
    cols: d => [esc(d.codigo), esc(d.nome), `${d.cargaHoraria} h`, tagAtivo(d.status)],
    form: async d => [{ name: 'codigo', label: 'Código', max: 20, required: true, value: d?.codigo }, { name: 'nome', label: 'Nome', max: 100, required: true, value: d?.nome },
      { name: 'cargaHoraria', label: 'Carga horária (horas)', type: 'number', min: 1, required: true, value: d?.cargaHoraria },
      { name: 'ementa', label: 'Ementa', type: 'textarea', max: 1000, value: d?.ementa }]
  },

  periodos: {
    titulo: 'Períodos letivos', sub: 'Semestres: planejado → em andamento → encerrado', novo: 'Novo período', api: api.periodos,
    filtros: async () => [{ name: 'q', label: 'Nome' }, { name: 'situacao', label: 'Situação', type: 'select', options: opcoesDe('PeriodoSituacao'), vazio: 'Todas' },
      { name: 'corrente', label: 'Corrente', type: 'select', options: SIM_NAO, vazio: 'Todos' }, { name: 'status', label: 'Status', type: 'select', options: ATIVOS, vazio: 'Todos' }],
    cab: ['Nome', 'Início', 'Fim', 'Situação', 'Status'],
    cols: p => [esc(p.nome), fmtDate(p.dataInicio), fmtDate(p.dataFim), tagSit('PeriodoSituacao', p.situacao), tagAtivo(p.status)],
    form: async p => [{ name: 'nome', label: 'Nome', max: 20, required: true, value: p?.nome, help: 'Ex.: 2026.1' },
      { name: 'dataInicio', label: 'Início', type: 'date', required: true, value: p?.dataInicio }, { name: 'dataFim', label: 'Fim', type: 'date', required: true, value: p?.dataFim }],
    extras: p => [p.situacao === 'PLANEJADO' ? acao('iniciar', p.id, 'Iniciar', '') : '', p.situacao === 'EM_ANDAMENTO' ? acao('encerrar', p.id, 'Encerrar', 'danger') : '',
      acao('dias', p.id, 'Dias não letivos')],
    handlers: recarregar => ({
      iniciar: id => executar(() => api.periodos.iniciar(id), { confirmar: 'Iniciar este período letivo?', ok: 'Período iniciado.', recarregar }),
      encerrar: id => executar(() => api.periodos.encerrar(id), { confirmar: 'Encerrar este período letivo?', ok: 'Período encerrado.', recarregar }),
      dias: id => { filtros['dias-nao-letivos'] = { periodoLetivoId: id }; go('admin/dias-nao-letivos'); }
    })
  },

  'dias-nao-letivos': {
    titulo: 'Dias não letivos', sub: 'Feriados, recessos e eventos: não geram aulas', novo: 'Novo dia não letivo', api: api.diasNaoLetivos, excluir: true,
    filtros: async () => [{ name: 'periodoLetivoId', label: 'Período letivo', type: 'select', options: await op.periodos(), vazio: 'Todos' }, { name: 'ano', label: 'Ano', type: 'number', min: 2000 }],
    cab: ['Data', 'Descrição', 'Tipo', 'Período'],
    cols: d => [fmtDate(d.data), esc(d.descricao), lbl('TipoDiaNaoLetivo', d.tipo), esc(d.periodoLetivoNome || 'Todos')],
    form: async d => [{ name: 'data', label: 'Data', type: 'date', required: true, value: d?.data }, { name: 'tipo', label: 'Tipo', type: 'select', options: opcoesDe('TipoDiaNaoLetivo'), required: true, value: d?.tipo },
      { name: 'descricao', label: 'Descrição', max: 150, required: true, value: d?.descricao, full: true },
      { name: 'periodoLetivoId', label: 'Período letivo', type: 'select', options: await op.periodos(), value: d?.periodoLetivoId, vazio: 'Vale para todos os períodos' }]
  },

  turmas: {
    titulo: 'Turmas', sub: 'Oferta de disciplinas por período', novo: 'Nova turma', api: api.turmas, detalhe: true, semDesativar: true,
    filtros: async () => {
      const [pe, di, pr, cu] = await Promise.all([op.periodos(), op.disciplinas(), op.professores(), op.cursos()]);
      return [{ name: 'q', label: 'Código ou disciplina' }, { name: 'periodoLetivoId', label: 'Período', type: 'select', options: pe, vazio: 'Todos' },
        { name: 'disciplinaId', label: 'Disciplina', type: 'select', options: di, vazio: 'Todas' }, { name: 'professorId', label: 'Professor', type: 'select', options: pr, vazio: 'Todos' },
        { name: 'cursoId', label: 'Curso (matriz)', type: 'select', options: cu, vazio: 'Todos' }, { name: 'situacao', label: 'Situação', type: 'select', options: opcoesDe('TurmaSituacao'), vazio: 'Todas' }];
    },
    cab: ['Disciplina', 'Turma', 'Período', 'Professor', 'Vagas', 'Situação'],
    cols: t => [`${esc(t.disciplina?.nome || '')}<div class="muted">${esc(t.disciplina?.codigo || '')}</div>`, esc(t.codigo), esc(t.periodoLetivo?.nome || ''),
      esc(t.professor?.nome || ''), `${t.vagasOcupadas}/${t.vagas}`, tagSit('TurmaSituacao', t.situacao)],
    semEditarNaLista: true,
    form: async () => {
      const [di, pe, pr] = await Promise.all([op.disciplinas(), op.periodos(), op.professores()]);
      return [{ name: 'disciplinaId', label: 'Disciplina', type: 'select', options: di, required: true }, { name: 'periodoLetivoId', label: 'Período letivo', type: 'select', options: pe, required: true },
        { name: 'professorId', label: 'Professor', type: 'select', options: pr, required: true }, { name: 'codigo', label: 'Código da turma', max: 10, required: true, help: 'Ex.: A, T01' },
        { name: 'vagas', label: 'Vagas', type: 'number', min: 1, required: true }];
    },
    aposCriar: t => go(`admin/turmas/${t.id}/horarios`)
  },

  matriculas: {
    titulo: 'Matrículas', sub: 'Estudantes matriculados em turmas', novo: 'Nova matrícula', api: { listar: api.matriculas.listar, criar: api.matricular }, detalhe: true, semDesativar: true,
    filtros: async () => {
      const [es, tu, pe] = await Promise.all([op.estudantes(), op.turmas(), op.periodos()]);
      return [{ name: 'estudanteId', label: 'Estudante', type: 'select', options: es, vazio: 'Todos' }, { name: 'turmaId', label: 'Turma', type: 'select', options: tu, vazio: 'Todas' },
        { name: 'periodoLetivoId', label: 'Período', type: 'select', options: pe, vazio: 'Todos' }, { name: 'situacao', label: 'Situação', type: 'select', options: opcoesDe('MatriculaSituacao'), vazio: 'Todas' }];
    },
    cab: ['Estudante', 'Disciplina', 'Turma', 'Período', 'Situação', 'Média', 'Frequência'],
    cols: m => [`${esc(m.estudante?.nome)}<div class="muted">${esc(m.estudante?.registroAcademico || '')}</div>`, esc(m.turma?.disciplinaNome || ''), esc(m.turma?.codigo || ''),
      esc(m.turma?.periodoLetivoNome || ''), tagSit('MatriculaSituacao', m.situacao) + (m.extracurricular ? ' ' + tag('Extracurricular') : ''), num(m.mediaFinal), fmtPct(m.frequenciaFinal)],
    form: async () => {
      const [es, tu] = await Promise.all([op.estudantes(), op.turmas({ situacao: '' })]);
      return [{ name: 'estudanteId', label: 'Estudante', type: 'select', options: es, required: true }, { name: 'turmaId', label: 'Turma', type: 'select', options: tu, required: true },
        { name: 'extracurricular', label: 'Extracurricular (disciplina fora da matriz do curso do estudante)', type: 'checkbox', full: true }];
    },
    extras: m => [acoesMatricula(m)],
    handlers: recarregar => handlersMatricula(recarregar)
  },

  aulas: {
    titulo: 'Aulas', sub: 'Aulas de todas as turmas', novo: 'Nova aula de reposição/extra', api: { listar: api.aulas, criar: api.criarAulaExtra }, detalhe: true, semDesativar: true, sort: 'data,desc',
    filtros: async () => [{ name: 'turmaId', label: 'Turma', type: 'select', options: await op.turmas(), vazio: 'Todas' }, { name: 'de', label: 'De', type: 'date' }, { name: 'ate', label: 'Até', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: opcoesDe('AulaStatus'), vazio: 'Todos' }, { name: 'tipo', label: 'Tipo', type: 'select', options: opcoesDe('AulaTipo'), vazio: 'Todos' }],
    cab: ['Data', 'Horário', 'Disciplina', 'Turma', 'Tipo', 'Status'],
    cols: a => [fmtDate(a.data), `${fmtHM(a.horaInicio)}–${fmtHM(a.horaFim)}`, esc(a.disciplinaNome || ''), esc(a.turmaCodigo || ''), lbl('AulaTipo', a.tipo), tagSit('AulaStatus', a.status)],
    form: async () => [{ name: 'turmaId', label: 'Turma', type: 'select', options: await op.turmas({ situacao: 'EM_ANDAMENTO' }), required: true },
      { name: 'tipo', label: 'Tipo', type: 'select', options: [['REPOSICAO', 'Reposição'], ['EXTRA', 'Extra']], required: true, value: 'REPOSICAO' },
      { name: 'data', label: 'Data', type: 'date', required: true, value: hojeISO() }, { name: 'sala', label: 'Sala', max: 50 },
      { name: 'horaInicio', label: 'Início', type: 'time', required: true }, { name: 'horaFim', label: 'Fim', type: 'time', required: true },
      { name: 'conteudo', label: 'Conteúdo', type: 'textarea', max: 1000 }]
  },

  auditoria: {
    titulo: 'Auditoria', sub: 'Registro das alterações feitas no sistema', api: { listar: api.auditoria }, semDesativar: true, sort: 'ocorridoEm,desc',
    filtros: async () => [{ name: 'entidade', label: 'Entidade', help: 'Ex.: Turma, Matricula' }, { name: 'acao', label: 'Ação', type: 'select', options: opcoesDe('AcaoAuditoria'), vazio: 'Todas' },
      { name: 'usuarioId', label: 'Usuário', type: 'select', options: await op.usuarios({ status: '' }), vazio: 'Todos' }, { name: 'entidadeId', label: 'ID da entidade' },
      { name: 'de', label: 'De', type: 'datetime-local' }, { name: 'ate', label: 'Até', type: 'datetime-local' }],
    prepararFiltros: f => ({ ...f, de: isoDT(f.de), ate: isoDT(f.ate) }),
    cab: ['Data/hora', 'Ação', 'Entidade', 'Usuário', 'IP'],
    cols: (l, ctx) => [fmtDateTime(l.ocorridoEm), tag(lbl('AcaoAuditoria', l.acao), l.acao === 'EXCLUSAO' ? 'f' : l.acao === 'CRIACAO' ? 'p' : 'm'),
      `${esc(l.entidade)}<div class="muted">${esc(l.entidadeId || '')}</div>`, esc(ctx.nomes?.get(l.usuarioId) || l.usuarioId || 'Sistema'), esc(l.ipOrigem || '')],
    contexto: async () => ({ nomes: new Map((await op.usuarios({ status: '' })).map(([id, n]) => [id, n])) }),
    extras: l => [acao('ver', l.id, 'Detalhes')],
    handlers: (recarregar, lista) => ({
      ver: id => {
        const l = lista().find(x => x.id === id);
        const js = v => (v == null ? '<span class="muted">—</span>' : `<pre class="json">${esc(JSON.stringify(v, null, 2))}</pre>`);
        mostrar(`${lbl('AcaoAuditoria', l.acao)} · ${l.entidade}`, `<p class="muted">${fmtDateTime(l.ocorridoEm)} · ${esc(l.ipOrigem || '')}</p>
          <div class="fgrid" style="margin-top:8px"><div><label>Antes</label>${js(l.dadosAntes)}</div><div><label>Depois</label>${js(l.dadosDepois)}</div></div>`, true);
      }
    })
  }
};

async function mudarSituacao(e, recarregar) {
  if (await formModal({ titulo: `Situação acadêmica — ${e.nome}`, campos: [{ name: 'situacaoAcademica', label: 'Situação', type: 'select', options: opcoesDe('SituacaoAcademica'), required: true, value: e.situacaoAcademica }],
    onSubmit: v => api.estudantes.situacao(e.id, v.situacaoAcademica) })) { toast('Situação atualizada.'); recarregar(); }
}

// ---------- Roteamento: admin/<recurso>/<id>/<aba>/... ----------
export async function renderAdmin(arg) {
  stopTick();
  const [recurso, id, ...resto] = (arg || '').split('/');
  if (!recurso) return home();
  const cfg = R[recurso];
  if (!cfg) return go('');
  if (id === undefined || id === '' || /^p\d+$/.test(id)) return lista(recurso, cfg, Number((id || 'p0').slice(1)) || 0);
  const DET = { turmas: () => pageTurma([id, ...resto].join('/'), { admin: true }), matriculas: () => pageMatricula(id, { admin: true }),
    aulas: () => pageAula(id, { admin: true }), estudantes: () => detEstudante(id, resto), professores: () => detProfessor(id, resto),
    cursos: () => detCurso(id), disciplinas: () => detDisciplina(id) };
  return DET[recurso] ? DET[recurso]() : go('admin/' + recurso);
}

async function home() {
  let diag = null;
  try { diag = await api.diagnostico(); } catch { /* opcional */ }
  const grupos = [
    ['Pessoas', [['usuarios', 'Contas de acesso, senhas e bloqueios'], ['estudantes', 'Vínculo, situação, boletim e histórico'], ['professores', 'Vínculo docente, turmas e grade']]],
    ['Catálogo', [['cursos', 'Cursos e matriz curricular'], ['disciplinas', 'Disciplinas e pré-requisitos'], ['periodos', 'Semestres e seu ciclo de vida'], ['dias-nao-letivos', 'Feriados, recessos e eventos']]],
    ['Oferta e acompanhamento', [['turmas', 'Turmas, horários, aulas, notas e diário'], ['matriculas', 'Matricular, trancar e cancelar'], ['aulas', 'Aulas, chamadas e presenças'], ['auditoria', 'Histórico de alterações']]]
  ];
  layout('Painel administrativo', state.me.usuario.nome, `
    ${grupos.map(([g, rs]) => `<h2 class="sec">${g}</h2><div class="home-grid">${rs.map(([k, d]) => `<a href="#admin/${k}" class="card click"><div class="title">${R[k].titulo}</div><div class="muted">${d}</div></a>`).join('')}</div>`).join('')}
    <h2 class="sec">Manutenção</h2><div class="card"><div class="kv">
      <div><span>Ambiente</span><b>${diag ? (diag.render ? 'Render (produção)' : 'Local / outro') : 'Indisponível'}</b></div>
      <div><span>Serviço identificado</span><b>${diag ? (diag.renderServiceId ? 'Sim' : 'Não') : '—'}</b></div></div>
      <p class="muted" style="margin-top:10px">A limpeza de dados (POST /admin/manutencao/limpar-dados) não está disponível na web: ela exige um cabeçalho de confirmação que o CORS do backend não libera.</p></div>`);
}

// ---------- Listagem genérica ----------
async function lista(nome, cfg, pagina) {
  const f = filtros[nome] || {};
  const recarregar = () => lista(nome, cfg, pagina);
  let campos, d, ctx = {};
  try {
    [campos, d, ctx] = await Promise.all([cfg.filtros(), cfg.api.listar({ ...(cfg.prepararFiltros ? cfg.prepararFiltros(f) : f), page: pagina, size: 20, sort: cfg.sort }),
      cfg.contexto ? cfg.contexto() : {}]);
  } catch (e) { layout(cfg.titulo, cfg.sub, errBox(e), ''); return; }
  const dados = itens(d);
  const temStatus = !cfg.semDesativar && !cfg.excluir;
  const linhas = dados.map(x => `<tr ${cfg.detalhe ? `class="click" data-href="admin/${nome}/${x.id}"` : ''}>${cfg.cols(x, ctx).map(v => `<td>${v ?? ''}</td>`).join('')}
    <td>${acoes(cfg.form && cfg.api.editar && !cfg.semEditarNaLista ? acao('editar', x.id, 'Editar') : '', ...(cfg.extras ? cfg.extras(x) : []),
      temStatus && cfg.api.desativar ? (x.status ? acao('desativar', x.id, 'Desativar', 'danger') : cfg.api.reativar ? acao('reativar', x.id, 'Reativar') : '') : '',
      cfg.excluir ? acao('excluir', x.id, 'Excluir', 'danger') : '')}</td></tr>`);
  const c = layout(cfg.titulo, cfg.sub, `
    <div class="toolbar"><span class="muted"></span>${cfg.novo && cfg.api.criar ? `<button class="btn sm" data-act="novo">${cfg.novo}</button>` : ''}</div>
    ${filtrosHtml(campos, f)}${tabela([...cfg.cab, ''], linhas)}${paginacao(d)}`, '');
  ligarFiltros(c, campos, v => { filtros[nome] = v; irPara('admin/' + nome, () => lista(nome, cfg, 0)); });
  c.querySelectorAll('[data-page]').forEach(b => b.onclick = () => go(`admin/${nome}/p${b.dataset.page}`));
  c.querySelectorAll('tr[data-href]').forEach(r => r.onclick = () => go(r.dataset.href));
  const salvar = async (item) => {
    const r = await formModal({ titulo: item ? `Editar — ${cfg.titulo}` : cfg.novo, campos: await cfg.form(item), onSubmit: v => (item ? cfg.api.editar(item.id, v) : cfg.api.criar(v)) });
    if (!r) return;
    toast(item ? 'Alterações salvas.' : 'Cadastro criado.');
    if (!item && cfg.aposCriar && r !== true) cfg.aposCriar(r); else recarregar();
  };
  bind(c, {
    novo: () => salvar(null),
    editar: id => salvar(dados.find(x => x.id === id)),
    desativar: id => executar(() => cfg.api.desativar(id), { confirmar: 'Desativar este cadastro? Ele pode ser reativado depois.', ok: 'Cadastro desativado.', recarregar }),
    reativar: id => executar(() => cfg.api.reativar(id), { ok: 'Cadastro reativado.', recarregar }),
    excluir: id => executar(() => cfg.api.excluir(id), { confirmar: 'Excluir este registro?', ok: 'Registro excluído.', recarregar }),
    ...(cfg.handlers ? cfg.handlers(recarregar, () => dados) : {})
  });
}

// ---------- Detalhes ----------
async function detEstudante(id, [aba, periodo = ''] = []) {
  aba = aba || 'matriculas';
  const base = `admin/estudantes/${id}`;
  const recarregar = () => detEstudante(id, [aba, periodo]);
  let e, corpo = '', depois = () => {};
  try { e = await api.estudantes.obter(id); } catch (err) { layout('Estudante', '', errBox(err), 'admin/estudantes'); return; }
  try {
    if (aba === 'matriculas') {
      const d = await api.matriculas.listar({ estudanteId: id, size: 100 });
      corpo = tabela(['Disciplina', 'Turma', 'Período', 'Situação', 'Média', 'Frequência', ''], itens(d).map(m => `<tr class="click" data-href="admin/matriculas/${m.id}">
        <td>${esc(m.turma?.disciplinaNome)}</td><td>${esc(m.turma?.codigo)}</td><td>${esc(m.turma?.periodoLetivoNome || '')}</td>
        <td>${tagSit('MatriculaSituacao', m.situacao)}</td><td>${num(m.mediaFinal)}</td><td>${fmtPct(m.frequenciaFinal)}</td><td>${acoesMatricula(m)}</td></tr>`), 'Nenhuma matrícula.');
      corpo = `<div class="toolbar"><span class="muted"></span><button class="btn sm" data-act="matricular">Matricular em turma</button></div>` + corpo;
      depois = c => bind(c, {
        ...handlersMatricula(recarregar),
        matricular: async () => {
          const tu = await op.turmas();
          if (await formModal({ titulo: `Matricular — ${e.nome}`, campos: [{ name: 'turmaId', label: 'Turma', type: 'select', options: tu, required: true },
            { name: 'extracurricular', label: 'Extracurricular (fora da matriz do curso)', type: 'checkbox', full: true }],
            onSubmit: v => api.matricular({ estudanteId: id, ...v }) })) { toast('Estudante matriculado.'); recarregar(); }
        }
      });
    } else if (aba === 'boletim') {
      const [b, pe] = await Promise.all([api.estudantes.boletim(id, periodo || undefined), op.periodos()]);
      const sel = periodo || b.periodo?.id || '';
      corpo = `<div class="toolbar"><div style="min-width:240px"><select id="per"><option value="">Período atual</option>${pe.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>${botoesExportar('boletim')}</div>
        ${tabela(['Disciplina', 'Notas', 'Média parcial', 'Média final', 'Frequência', 'Situação'], (b.disciplinas || []).map(d => `<tr><td><b>${esc(d.disciplinaNome)}</b><div class="muted">${esc(d.disciplinaCodigo)} · Turma ${esc(d.turmaCodigo)}</div></td>
          <td>${(d.notas || []).map(n => `${esc(n.nome)}: <b>${n.valor == null ? '—' : num(n.valor)}</b>`).join('<br>') || '—'}</td><td>${num(d.mediaParcial)}</td><td><b>${num(d.mediaFinal)}</b></td>
          <td>${fmtPct(d.frequenciaFinal ?? d.frequenciaParcial)}</td><td>${tagSit('MatriculaSituacao', d.situacao)}</td></tr>`), 'Nenhuma disciplina neste período.')}`;
      depois = c => {
        c.querySelector('#per').onchange = ev => go(`${base}/boletim${ev.target.value ? '/' + ev.target.value : ''}`);
        ligarExportar(c, { boletim: (fmt, ext) => api.estudantes.exportarBoletim(id, fmt, sel || undefined, `boletim-${e.registroAcademico || e.nome}.${ext}`.replace(/[^\w.-]+/g, '_')) });
      };
    } else if (aba === 'historico') {
      const h = await api.estudantes.historico(id);
      corpo = `<div class="stats"><div class="card stat"><b>${num(h.coeficienteRendimento)}</b><span>Coeficiente de rendimento</span></div><div class="card stat"><b>${h.cargaHorariaAprovada} h</b><span>Carga horária aprovada</span></div></div>
        ${(h.periodos || []).map(p => `<h2 class="sec">${esc(p.nome)}</h2>${tabela(['Disciplina', 'Carga horária', 'Média final', 'Frequência final', 'Situação'], p.disciplinas.map(d => `<tr><td>${esc(d.disciplinaNome)}<div class="muted">${esc(d.disciplinaCodigo)}</div></td>
          <td>${d.cargaHoraria} h</td><td>${num(d.mediaFinal)}</td><td>${fmtPct(d.frequenciaFinal)}</td><td>${tagSit('MatriculaSituacao', d.situacao)}</td></tr>`))}`).join('') || '<div class="card muted" style="margin-top:12px">Sem histórico.</div>'}`;
    } else if (aba === 'grade') {
      const [g, pe] = await Promise.all([api.estudantes.grade(id, periodo || undefined), op.periodos()]);
      const sel = periodo || g?.periodo?.id || '';
      corpo = `<div class="toolbar"><div style="min-width:240px"><select id="per"><option value="">Período atual</option>${pe.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>${gradeHtml(g)}`;
      depois = c => { c.querySelector('#per').onchange = ev => go(`${base}/grade${ev.target.value ? '/' + ev.target.value : ''}`); };
    }
  } catch (err) { corpo = errBox(err); }
  const c = layout(e.nome, `RA ${e.registroAcademico || '—'} · ${e.curso?.nome || ''}`, `
    <div class="card"><div class="kv"><div><span>Curso</span><b>${esc(e.curso?.nome || '')}</b></div><div><span>Ingresso</span><b>${fmtDate(e.dataIngresso)}</b></div>
      <div><span>Situação acadêmica</span><b>${tagSit('SituacaoAcademica', e.situacaoAcademica)}</b></div><div><span>Cadastro</span><b>${tagAtivo(e.status)}</b></div></div>
      <div class="acts" style="margin-top:12px"><button class="btn sm outline" data-act="editarE">Editar</button><button class="btn sm outline" data-act="situacaoE">Situação acadêmica</button></div></div>
    ${abas([['matriculas', 'Matrículas'], ['boletim', 'Boletim'], ['historico', 'Histórico'], ['grade', 'Grade semanal']], aba, base)}${corpo}`, 'admin/estudantes');
  c.querySelectorAll('tr[data-href]').forEach(r => r.onclick = () => go(r.dataset.href));
  bind(c, {
    editarE: async () => { if (await formModal({ titulo: 'Editar estudante', campos: await R.estudantes.form(e), onSubmit: v => api.estudantes.editar(id, v) })) { toast('Alterações salvas.'); recarregar(); } },
    situacaoE: () => mudarSituacao(e, recarregar)
  });
  depois(c);
}

async function detProfessor(id, [aba, periodo = ''] = []) {
  aba = aba || 'turmas';
  const base = `admin/professores/${id}`;
  let p, corpo = '', depois = () => {};
  try { p = await api.professores.obter(id); } catch (err) { layout('Professor', '', errBox(err), 'admin/professores'); return; }
  try {
    if (aba === 'turmas') {
      const d = await api.professores.turmas(id);
      corpo = tabela(['Disciplina', 'Turma', 'Período', 'Vagas', 'Horários', 'Situação'], itens(d).map(t => `<tr class="click" data-href="admin/turmas/${t.id}"><td>${esc(t.disciplina?.nome)}</td>
        <td>${esc(t.codigo)}</td><td>${esc(t.periodoLetivo?.nome || '')}</td><td>${t.vagasOcupadas}/${t.vagas}</td><td>${(t.horarios || []).map(horario).join('<br>')}</td><td>${tagSit('TurmaSituacao', t.situacao)}</td></tr>`), 'Nenhuma turma.');
    } else {
      const [g, pe] = await Promise.all([api.professores.grade(id, periodo || undefined), op.periodos()]);
      const sel = periodo || g?.periodo?.id || '';
      corpo = `<div class="toolbar"><div style="min-width:240px"><select id="per"><option value="">Período atual</option>${pe.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>${gradeHtml(g, { mostrarProfessor: false })}`;
      depois = c => { c.querySelector('#per').onchange = ev => go(`${base}/grade${ev.target.value ? '/' + ev.target.value : ''}`); };
    }
  } catch (err) { corpo = errBox(err); }
  const c = layout(p.nome, `Registro ${p.registro} · ${p.departamento}`, `
    <div class="card"><div class="kv"><div><span>Titulação</span><b>${lbl('Titulacao', p.titulacao) || '—'}</b></div><div><span>Contratação</span><b>${fmtDate(p.dataContratacao) || '—'}</b></div>
      <div><span>Cadastro</span><b>${tagAtivo(p.status)}</b></div></div>
      <div class="acts" style="margin-top:12px"><button class="btn sm outline" data-act="editarP">Editar</button></div></div>
    ${abas([['turmas', 'Turmas'], ['grade', 'Grade semanal']], aba, base)}${corpo}`, 'admin/professores');
  c.querySelectorAll('tr[data-href]').forEach(r => r.onclick = () => go(r.dataset.href));
  bind(c, { editarP: async () => { if (await formModal({ titulo: 'Editar professor', campos: await R.professores.form(p), onSubmit: v => api.professores.editar(id, v) })) { toast('Alterações salvas.'); detProfessor(id, [aba, periodo]); } } });
  depois(c);
}

async function detCurso(id) {
  const recarregar = () => detCurso(id);
  let cu, mz;
  try { [cu, mz] = await Promise.all([api.cursos.obter(id), api.cursos.matriz(id)]); } catch (err) { layout('Curso', '', errBox(err), 'admin/cursos'); return; }
  const itensM = [...mz].sort((a, b) => a.periodoSugerido - b.periodoSugerido || a.disciplina.nome.localeCompare(b.disciplina.nome, 'pt-BR'));
  const c = layout(cu.nome, `${cu.codigo} · ${cu.duracaoSemestres} semestres`, `
    <div class="card"><p>${esc(cu.descricao || '')}</p><div class="acts" style="margin-top:12px"><button class="btn sm outline" data-act="editarC">Editar curso</button>
      <button class="btn sm outline" data-act="turmasC">Turmas deste curso</button></div></div>
    <div class="toolbar" style="margin-top:16px"><h2 class="sec" style="margin:0">Matriz curricular</h2><button class="btn sm" data-act="addM">Incluir disciplina</button></div>
    ${tabela(['Semestre', 'Disciplina', 'Carga horária', 'Tipo', ''], itensM.map(i => `<tr><td>${i.periodoSugerido}º</td><td>${esc(i.disciplina.nome)}<div class="muted">${esc(i.disciplina.codigo)}</div></td>
      <td>${i.disciplina.cargaHoraria} h</td><td>${i.obrigatoria ? tag('Obrigatória', 'p') : tag('Optativa')}</td>
      <td>${acoes(acao('editarM', i.id, 'Editar'), acao('removerM', i.id, 'Remover', 'danger'))}</td></tr>`), 'Matriz vazia.')}`, 'admin/cursos');
  bind(c, {
    editarC: async () => { if (await formModal({ titulo: 'Editar curso', campos: await R.cursos.form(cu), onSubmit: v => api.cursos.editar(id, v) })) { toast('Alterações salvas.'); recarregar(); } },
    turmasC: () => { filtros.turmas = { cursoId: id }; go('admin/turmas'); },
    addM: async () => {
      if (await formModal({ titulo: 'Incluir disciplina na matriz', campos: [{ name: 'disciplinaId', label: 'Disciplina', type: 'select', options: await op.disciplinas(), required: true },
        { name: 'periodoSugerido', label: 'Semestre sugerido', type: 'number', min: 1, max: cu.duracaoSemestres, required: true },
        { name: 'obrigatoria', label: 'Obrigatória', type: 'checkbox', value: true }],
        onSubmit: v => api.cursos.addMatriz(id, v) })) { toast('Disciplina incluída.'); recarregar(); }
    },
    editarM: async iid => {
      const i = mz.find(x => x.id === iid);
      if (await formModal({ titulo: `Matriz — ${i.disciplina.nome}`, campos: [{ name: 'periodoSugerido', label: 'Semestre sugerido', type: 'number', min: 1, required: true, value: i.periodoSugerido },
        { name: 'obrigatoria', label: 'Obrigatória', type: 'checkbox', value: i.obrigatoria }],
        onSubmit: v => api.cursos.editarMatriz(iid, v) })) { toast('Matriz atualizada.'); recarregar(); }
    },
    removerM: iid => executar(() => api.cursos.removerMatriz(iid), { confirmar: 'Remover esta disciplina da matriz?', ok: 'Disciplina removida.', recarregar })
  });
}

async function detDisciplina(id) {
  const recarregar = () => detDisciplina(id);
  let d, pre;
  try { [d, pre] = await Promise.all([api.disciplinas.obter(id), api.disciplinas.preRequisitos(id)]); } catch (err) { layout('Disciplina', '', errBox(err), 'admin/disciplinas'); return; }
  const c = layout(d.nome, `${d.codigo} · ${d.cargaHoraria} h`, `
    <div class="card"><label style="margin-top:0">Ementa</label><p>${esc(d.ementa || '—')}</p>
      <div class="acts" style="margin-top:12px"><button class="btn sm outline" data-act="editarD">Editar disciplina</button></div></div>
    <div class="toolbar" style="margin-top:16px"><h2 class="sec" style="margin:0">Pré-requisitos</h2><button class="btn sm" data-act="addP">Adicionar pré-requisito</button></div>
    ${tabela(['Código', 'Disciplina', 'Carga horária', ''], pre.map(p => `<tr><td>${esc(p.codigo)}</td><td>${esc(p.nome)}</td><td>${p.cargaHoraria} h</td>
      <td>${acoes(acao('removerP', p.id, 'Remover', 'danger'))}</td></tr>`), 'Sem pré-requisitos.')}`, 'admin/disciplinas');
  bind(c, {
    editarD: async () => { if (await formModal({ titulo: 'Editar disciplina', campos: await R.disciplinas.form(d), onSubmit: v => api.disciplinas.editar(id, v) })) { toast('Alterações salvas.'); recarregar(); } },
    addP: async () => {
      const opts = (await op.disciplinas()).filter(([v]) => v !== id && !pre.some(p => p.id === v));
      if (await formModal({ titulo: 'Adicionar pré-requisito', campos: [{ name: 'preRequisitoId', label: 'Disciplina exigida antes', type: 'select', options: opts, required: true }],
        onSubmit: v => api.disciplinas.addPreRequisito(id, v.preRequisitoId) })) { toast('Pré-requisito adicionado.'); recarregar(); }
    },
    removerP: pid => executar(() => api.disciplinas.removerPreRequisito(id, pid), { confirmar: 'Remover este pré-requisito?', ok: 'Pré-requisito removido.', recarregar })
  });
}
