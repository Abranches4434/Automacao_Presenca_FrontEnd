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

  // Períodos letivos
  if (recurso === 'periodos') {
    let data;
    try { data = await api.adminListar('periodos-letivos'); } catch (e) { layout('Períodos letivos', state.me.usuario.nome, errBox(e)); return; }
    const items = Array.isArray(data) ? data : (data.content || []);
    const rows = items.map(p => `<tr><td>${esc(p.nome || '')}</td><td>${esc(p.dataInicio || '')}</td><td>${esc(p.dataFim || '')}</td><td>${esc(p.situacao || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nenhum período.</td></tr>';
    layout('Períodos letivos', state.me.usuario.nome, `<div class="card"><h2>Períodos letivos</h2><div class="card tw"><table class="tbl"><thead><tr><th>Nome</th><th>Início</th><th>Fim</th><th>Situação</th></tr></thead><tbody>${rows}</tbody></table></div></div>`);
    return;
  }

  // Turmas
  if (recurso === 'turmas') {
    let data;
    try { data = await api.adminListar('turmas'); } catch (e) { layout('Turmas', state.me.usuario.nome, errBox(e)); return; }
    const items = Array.isArray(data) ? data : (data.content || []);
    const rows = items.map(t => `<tr><td>${esc(t.disciplina?.nome || '')}</td><td>${esc(t.codigo || '')}</td><td>${esc(t.professor?.nome || '')}</td><td>${t.vagasOcupadas || 0}/${t.vagas || 0}</td><td>${esc(t.situacao || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nenhuma turma.</td></tr>';
    layout('Turmas', state.me.usuario.nome, `<div class="card"><h2>Turmas</h2><div class="card tw"><table class="tbl"><thead><tr><th>Disciplina</th><th>Código</th><th>Professor</th><th>Vagas</th><th>Situação</th></tr></thead><tbody>${rows}</tbody></table></div></div>`);
    return;
  }

  // Matrículas
  if (recurso === 'matriculas') {
    let data;
    try { data = await api.adminListar('matriculas'); } catch (e) { layout('Matrículas', state.me.usuario.nome, errBox(e)); return; }
    const items = Array.isArray(data) ? data : (data.content || []);
    const rows = items.map(m => `<tr><td>${esc(m.estudante?.nome || '')}</td><td>${esc(m.turma?.disciplinaNome || '')}</td><td>${esc(m.turma?.codigo || '')}</td><td>${esc(m.situacao || '')}</td><td>${m.mediaFinal ?? '—'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nenhuma matrícula.</td></tr>';
    layout('Matrículas', state.me.usuario.nome, `<div class="card"><h2>Matrículas</h2><div class="card tw"><table class="tbl"><thead><tr><th>Estudante</th><th>Disciplina</th><th>Turma</th><th>Situação</th><th>Média</th></tr></thead><tbody>${rows}</tbody></table></div></div>`);
    return;
  }

  // Aulas
  if (recurso === 'aulas') {
    let data;
    try { data = await api.adminListar('aulas'); } catch (e) { layout('Aulas', state.me.usuario.nome, errBox(e)); return; }
    const items = Array.isArray(data) ? data : (data.content || []);
    const rows = items.map(a => `<tr><td>${esc(a.disciplinaNome || '')}</td><td>${esc(a.turmaCodigo || '')}</td><td>${esc(a.data || '')}</td><td>${esc(a.horaInicio || '')}–${esc(a.horaFim || '')}</td><td>${esc(a.status || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nenhuma aula.</td></tr>';
    layout('Aulas', state.me.usuario.nome, `<div class="card"><h2>Aulas</h2><div class="card tw"><table class="tbl"><thead><tr><th>Disciplina</th><th>Turma</th><th>Data</th><th>Horário</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div></div>`);
    return;
  }

  // Auditoria
  if (recurso === 'auditoria') {
    let data;
    try { data = await api.adminListar('auditoria'); } catch (e) { layout('Auditoria', state.me.usuario.nome, errBox(e)); return; }
    const items = Array.isArray(data) ? data : (data.content || []);
    const rows = items.map(l => `<tr><td>${esc(l.acao || '')}</td><td>${esc(l.entidade || '')}</td><td>${esc(l.ocorridoEm || '')}</td><td>${esc(l.usuarioId || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nenhum registro.</td></tr>';
    layout('Auditoria', state.me.usuario.nome, `<div class="card"><h2>Auditoria</h2><div class="card tw"><table class="tbl"><thead><tr><th>Ação</th><th>Entidade</th><th>Data/hora</th><th>Usuário</th></tr></thead><tbody>${rows}</tbody></table></div></div>`);
    return;
  }

  // Demais recursos: placeholder
  layout(recurso.charAt(0).toUpperCase() + recurso.slice(1), state.me.usuario.nome, `
    <div class="card"><p class="muted">Recurso "${esc(recurso)}" em desenvolvimento.</p></div>
  `);
}
