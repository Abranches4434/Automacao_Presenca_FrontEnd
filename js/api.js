import { http } from './http.js';
import { setTokens } from './session.js';

// Somente endpoints que existem no backend (ver README).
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
  me: () => http('/me'),                                  // { usuario, perfis[], estudante, professor }
  trocarSenha: (senhaAntiga, novaSenha) => http('/me/senha', { method: 'PATCH', body: { senhaAntiga, novaSenha } }),

  // --- Aluno
  minhasMatriculas: () => http('/me/matriculas?size=100'),              // Page<MatriculaResponse>
  minhaFrequencia: id => http(`/me/matriculas/${id}/presencas`),         // FrequenciaMatriculaResponse
  minhasAulasHoje: perfil => http('/me/aulas' + (perfil ? `?perfil=${perfil}` : '')), // AulaResponse[] (hoje)
  checkin: (aulaId, codigo) => http(`/aulas/${aulaId}/checkin`, { method: 'POST', body: { codigo } }),

  // --- Professor
  abrirChamada: (aulaId, duracaoMinutos) => http(`/aulas/${aulaId}/abrir-chamada`, { method: 'POST', body: duracaoMinutos ? { duracaoMinutos } : {} }),
  encerrarChamada: aulaId => http(`/aulas/${aulaId}/encerrar-chamada`, { method: 'POST' }),
  chamada: aulaId => http(`/aulas/${aulaId}/chamada`),                   // { codigo, expiraEm }
  aula: aulaId => http(`/aulas/${aulaId}`),
  presencasDaAula: aulaId => http(`/aulas/${aulaId}/presencas`),         // PresencaResponse[]
  matriculasDaTurma: turmaId => http(`/turmas/${turmaId}/matriculas?size=300`), // Page<MatriculaResponse>

  // --- Administração (somente perfil ADMIN)
  adminListar: (recurso, params = '') => http(`/${recurso}${params}`),
  adminCriar: (recurso, body) => http(`/${recurso}`, { method: 'POST', body }),
  adminEditar: (recurso, id, body) => http(`/${recurso}/${id}`, { method: 'PUT', body }),
  adminDesativar: (recurso, id) => http(`/${recurso}/${id}`, { method: 'DELETE' }),
  adminReativar: (recurso, id) => http(`/${recurso}/${id}/reativar`, { method: 'PATCH' })
};
