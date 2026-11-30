import { api } from '../api.js';
import { $app, state, esc, errBox } from '../utils.js';
import { layout } from '../ui/layout.js';

const RECURSOS = ['usuarios', 'estudantes', 'professores', 'cursos', 'disciplinas', 'periodos', 'turmas', 'matriculas', 'aulas', 'auditoria'];

export async function renderAdmin(arg) {
  const recurso = (arg || '').trim();
  if (!recurso) {
    layout('Painel administrativo', state.me.usuario.nome, `
      <div class="card">
        <h2>Painel administrativo</h2>
        <p class="muted">Selecione um recurso para gerenciar.</p>
        <ul class="admin-list">
          ${RECURSOS.map(r => `<li><a href="#admin/${r}">${r.charAt(0).toUpperCase() + r.slice(1)}</a></li>`).join('')}
        </ul>
      </div>
    `);
    return;
  }

  // Implementação inicial: listagem genérica para 'usuarios'
  if (recurso === 'usuarios') {
    let data;
    try {
      data = await api.adminListar('usuarios');
    } catch (e) {
      layout('Usuários', state.me.usuario.nome, errBox(e));
      return;
    }
    const items = Array.isArray(data) ? data : (data.content || []);
    const rows = items.map(u => `<tr><td>${esc(u.nome || '')}</td><td>${esc(u.email || '')}</td><td>${u.administrador ? 'Sim' : 'Não'}</td><td>${u.status === false ? 'Inativo' : 'Ativo'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nenhum usuário.</td></tr>';
    layout('Usuários', state.me.usuario.nome, `
      <div class="card">
        <h2>Usuários</h2>
        <div class="card tw"><table class="tbl"><thead><tr><th>Nome</th><th>E-mail</th><th>Admin</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>
      </div>
    `);
    return;
  }

  // Listagens simples para outros recursos
  const simples = {
    estudantes: (it) => `<tr><td>${esc(it.nome || '')}</td><td>${esc(it.registroAcademico || '')}</td><td>${esc(it.curso?.nome || '')}</td><td>${esc(it.situacaoAcademica || '')}</td></tr>`,
    professores: (it) => `<tr><td>${esc(it.nome || '')}</td><td>${esc(it.registro || '')}</td><td>${esc(it.departamento || '')}</td><td>${esc(it.titulacao || '')}</td></tr>`,
    cursos: (it) => `<tr><td>${esc(it.codigo || '')}</td><td>${esc(it.nome || '')}</td><td>${it.duracaoSemestres || ''}</td><td>${it.status === false ? 'Inativo' : 'Ativo'}</td></tr>`,
    disciplinas: (it) => `<tr><td>${esc(it.codigo || '')}</td><td>${esc(it.nome || '')}</td><td>${it.cargaHoraria || ''}</td><td>${it.status === false ? 'Inativa' : 'Ativa'}</td></tr>`
  };
  if (simples[recurso]) {
    let data;
    try {
      data = await api.adminListar(recurso === 'estudantes' ? 'estudantes' : recurso);
    } catch (e) {
      layout(recurso, state.me.usuario.nome, errBox(e));
      return;
    }
    const items = Array.isArray(data) ? data : (data.content || []);
    const rows = items.map(simples[recurso]).join('') || '<tr><td colspan="4" class="muted">Nenhum registro.</td></tr>';
    const headers = {
      estudantes: ['Nome', 'RA', 'Curso', 'Situação'],
      professores: ['Nome', 'Registro', 'Departamento', 'Titulação'],
      cursos: ['Código', 'Nome', 'Semestres', 'Status'],
      disciplinas: ['Código', 'Nome', 'Carga horária', 'Status']
    }[recurso];
    layout(recurso.charAt(0).toUpperCase() + recurso.slice(1), state.me.usuario.nome, `
      <div class="card">
        <h2>${recurso.charAt(0).toUpperCase() + recurso.slice(1)}</h2>
        <div class="card tw"><table class="tbl"><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      </div>
    `);
    return;
  }

  // Demais recursos: placeholder
  layout(recurso.charAt(0).toUpperCase() + recurso.slice(1), state.me.usuario.nome, `
    <div class="card"><p class="muted">Recurso "${esc(recurso)}" em desenvolvimento.</p></div>
  `);
}
