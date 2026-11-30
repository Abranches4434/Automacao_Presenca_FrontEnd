import { http, qs, download } from './http.js';
import { setTokens } from './session.js';

// Somente endpoints que existem no backend (ver README). Listagens devolvem Page<...> ({ content, ... }).
// Fora do front por decisão: BLE (/me/token-ble, /aulas/{id}/detectar-presenca — exclusivo do app mobile) e
// POST /admin/manutencao/limpar-dados (exige o header X-Confirmacao, que o CORS do backend não libera).
const get = (p, q) => http(p + qs(q));
const post = (p, body) => http(p, { method: 'POST', body });
const put = (p, body) => http(p, { method: 'PUT', body });
const patch = (p, body) => http(p, { method: 'PATCH', body });
const del = p => http(p, { method: 'DELETE' });

// CRUD padrão: listar, obter, criar, editar, desativar (DELETE lógico) e, quando existe, reativar
const leitura = base => ({ listar: q => get(base, q), obter: id => get(`${base}/${id}`) });
const crud = (base, reativavel = true) => ({
  ...leitura(base),
  criar: body => post(base, body),
  editar: (id, body) => put(`${base}/${id}`, body),
  desativar: id => del(`${base}/${id}`),
  ...(reativavel ? { reativar: id => patch(`${base}/${id}/reativar`) } : {})
});

export const api = {
  // --- Autenticação
  async login(email, senha) {
    const t = await http('/auth/login', { method: 'POST', body: { email: email.trim(), senha }, auth: false });
    setTokens({ accessToken: t.accessToken, refreshToken: t.refreshToken });
    return t; // { accessToken, refreshToken, expiresIn, tokenType, senhaTemporaria }
  },
  async logout(refreshToken) {
    if (refreshToken) await http('/auth/logout', { method: 'POST', body: { refreshToken } }).catch(() => {});
  },
  logoutTodos: () => post('/auth/logout-todos'),
  esqueciSenha: email => http('/auth/esqueci-senha', { method: 'POST', body: { email: email.trim() }, auth: false }),
  redefinirSenha: (token, novaSenha) => http('/auth/redefinir-senha', { method: 'POST', body: { token, novaSenha }, auth: false }),

  // --- Eu (qualquer perfil)
  me: () => http('/me'),                                  // { usuario, perfis[], estudante, professor }
  atualizarPerfil: body => patch('/me', body),            // { nome, email }
  trocarSenha: (senhaAntiga, novaSenha) => patch('/me/senha', { senhaAntiga, novaSenha }),
  minhaGrade: (perfil, periodoLetivoId) => get('/me/grade-semanal', { perfil, periodoLetivoId }),

  // --- Aluno
  minhasMatriculas: q => get('/me/matriculas', { size: 100, ...q }),     // Page<MatriculaResponse>
  minhaFrequencia: id => http(`/me/matriculas/${id}/presencas`),         // FrequenciaMatriculaResponse
  minhasNotas: id => http(`/me/matriculas/${id}/notas`),                 // NotasMatriculaResponse
  minhasAulasHoje: (perfil, data) => get('/me/aulas', { perfil, data }), // AulaResponse[] (hoje ou ?data=)
  meuBoletim: periodoLetivoId => get('/me/boletim', { periodoLetivoId }),
  meuHistorico: () => http('/me/historico'),
  exportarMeuBoletim: (formato, periodoLetivoId, nome) => download('/me/boletim/exportar' + qs({ formato, periodoLetivoId }), nome),
  checkin: (aulaId, codigo) => post(`/aulas/${aulaId}/checkin`, { codigo }),

  // --- Aulas e chamada
  aulas: q => get('/aulas', q),
  aula: aulaId => http(`/aulas/${aulaId}`),
  criarAulaExtra: body => post('/aulas', body),
  conteudoAula: (aulaId, conteudo) => patch(`/aulas/${aulaId}`, { conteudo }),
  cancelarAula: (aulaId, motivo) => post(`/aulas/${aulaId}/cancelar`, { motivo }),
  abrirChamada: (aulaId, duracaoMinutos) => post(`/aulas/${aulaId}/abrir-chamada`, duracaoMinutos ? { duracaoMinutos } : {}),
  reabrirChamada: (aulaId, duracaoMinutos) => post(`/aulas/${aulaId}/reabrir-chamada`, duracaoMinutos ? { duracaoMinutos } : {}),
  encerrarChamada: aulaId => post(`/aulas/${aulaId}/encerrar-chamada`),
  chamada: aulaId => http(`/aulas/${aulaId}/chamada`),                   // { codigo, expiraEm }
  presencasDaAula: aulaId => http(`/aulas/${aulaId}/presencas`),         // PresencaResponse[]
  lancarPresencas: (aulaId, itens) => put(`/aulas/${aulaId}/presencas`, { itens }), // [{ matriculaId, situacao, justificativa }]
  editarPresenca: (id, situacao, justificativa) => patch(`/presencas/${id}`, { situacao, justificativa }),

  // --- Turmas
  turmas: { ...crud('/turmas', false), cancelar: id => del(`/turmas/${id}`) },
  matriculasDaTurma: (turmaId, q) => get(`/turmas/${turmaId}/matriculas`, { size: 300, ...q }), // Page<MatriculaResponse>
  iniciarTurma: id => post(`/turmas/${id}/iniciar`),
  encerrarTurma: (id, forcar) => post(`/turmas/${id}/encerrar`, forcar ? { forcar: true } : {}),
  reabrirTurma: (id, motivo) => post(`/turmas/${id}/reabrir`, { motivo }),
  gerarAulas: id => post(`/turmas/${id}/gerar-aulas`),
  horarios: id => http(`/turmas/${id}/horarios`),
  addHorario: (id, body) => post(`/turmas/${id}/horarios`, body),
  editarHorario: (id, body) => put(`/horarios-aula/${id}`, body),
  removerHorario: id => del(`/horarios-aula/${id}`),
  diario: id => http(`/turmas/${id}/diario`),
  pautaNotas: id => http(`/turmas/${id}/pauta`),
  frequenciaTurma: id => http(`/turmas/${id}/frequencia`),
  exportarDiario: (id, formato, nome) => download(`/turmas/${id}/diario/exportar` + qs({ formato }), nome),
  exportarPauta: (id, formato, nome) => download(`/turmas/${id}/pauta/exportar` + qs({ formato }), nome),

  // --- Avaliações e notas
  avaliacoes: turmaId => http(`/turmas/${turmaId}/avaliacoes`),
  criarAvaliacao: (turmaId, body) => post(`/turmas/${turmaId}/avaliacoes`, body),
  avaliacao: id => http(`/avaliacoes/${id}`),
  editarAvaliacao: (id, body) => put(`/avaliacoes/${id}`, body),
  excluirAvaliacao: id => del(`/avaliacoes/${id}`),
  notasAvaliacao: id => http(`/avaliacoes/${id}/notas`),
  lancarNotas: (id, itens) => put(`/avaliacoes/${id}/notas`, { itens }), // [{ matriculaId, valor }]
  editarNota: (id, valor) => patch(`/notas/${id}`, { valor }),

  // --- Matrículas
  matriculas: leitura('/matriculas'),
  matricular: body => post('/matriculas', body),          // { estudanteId, turmaId, extracurricular }
  cancelarMatricula: id => del(`/matriculas/${id}`),
  trancarMatricula: id => post(`/matriculas/${id}/trancar`),
  destrancarMatricula: id => post(`/matriculas/${id}/destrancar`),
  notasMatricula: id => http(`/matriculas/${id}/notas`),
  frequenciaMatricula: id => http(`/matriculas/${id}/presencas`),

  // --- Cadastros (ADMIN)
  usuarios: {
    ...crud('/usuarios'),
    trocarSenha: (id, senhaAntiga, novaSenha) => patch(`/usuarios/senha/${id}`, { senhaAntiga, novaSenha }),
    desbloquear: id => post(`/usuarios/${id}/desbloquear`),
    resetarSenha: id => post(`/usuarios/${id}/resetar-senha`) // { senhaTemporaria }
  },
  estudantes: {
    ...crud('/estudantes'),
    situacao: (id, situacaoAcademica) => patch(`/estudantes/${id}/situacao`, { situacaoAcademica }),
    boletim: (id, periodoLetivoId) => get(`/estudantes/${id}/boletim`, { periodoLetivoId }),
    historico: id => http(`/estudantes/${id}/historico`),
    grade: (id, periodoLetivoId) => get(`/estudantes/${id}/grade-semanal`, { periodoLetivoId }),
    exportarBoletim: (id, formato, periodoLetivoId, nome) => download(`/estudantes/${id}/boletim/exportar` + qs({ formato, periodoLetivoId }), nome)
  },
  professores: {
    ...crud('/professores'),
    turmas: (id, q) => get(`/professores/${id}/turmas`, { size: 100, ...q }),
    grade: (id, periodoLetivoId) => get(`/professores/${id}/grade-semanal`, { periodoLetivoId })
  },
  cursos: {
    ...crud('/cursos'),
    matriz: id => http(`/cursos/${id}/matriz`),
    addMatriz: (id, body) => post(`/cursos/${id}/matriz`, body),
    editarMatriz: (itemId, body) => put(`/matriz/${itemId}`, body),
    removerMatriz: itemId => del(`/matriz/${itemId}`)
  },
  disciplinas: {
    ...crud('/disciplinas'),
    preRequisitos: id => http(`/disciplinas/${id}/pre-requisitos`),
    addPreRequisito: (id, preRequisitoId) => post(`/disciplinas/${id}/pre-requisitos`, { preRequisitoId }),
    removerPreRequisito: (id, preId) => del(`/disciplinas/${id}/pre-requisitos/${preId}`)
  },
  periodos: {
    ...crud('/periodos-letivos'),
    iniciar: id => post(`/periodos-letivos/${id}/iniciar`),
    encerrar: id => post(`/periodos-letivos/${id}/encerrar`)
  },
  diasNaoLetivos: { ...crud('/dias-nao-letivos', false), excluir: id => del(`/dias-nao-letivos/${id}`) },
  auditoria: q => get('/auditoria', q),
  diagnostico: () => http('/admin/manutencao/diagnostico')
};
