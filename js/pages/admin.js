// Painel administrativo (replicação simplificada do app mobile).
// Implementação inicial: listagem de recursos disponíveis.
import { api } from '../api.js';
import { $app, state } from '../utils.js';
import { layout } from '../ui/layout.js';

export async function renderAdmin() {
  layout('Painel administrativo', state.me.usuario.nome, `

    <div class="card">
      <h2>Painel administrativo</h2>
      <p class="muted">Gerencie pessoas, acadêmico, ofertas e aulas. (Versão web inicial — CRUD completo em evolução.)</p>
      <ul class="admin-list">
        <li><a href="#admin/usuarios">Usuários</a></li>
        <li><a href="#admin/estudantes">Estudantes</a></li>
        <li><a href="#admin/professores">Professores</a></li>
        <li><a href="#admin/cursos">Cursos</a></li>
        <li><a href="#admin/disciplinas">Disciplinas</a></li>
        <li><a href="#admin/periodos">Períodos letivos</a></li>
        <li><a href="#admin/turmas">Turmas</a></li>
        <li><a href="#admin/matriculas">Matrículas</a></li>
        <li><a href="#admin/aulas">Aulas e chamadas</a></li>
        <li><a href="#admin/auditoria">Auditoria</a></li>
      </ul>
    </div>
  `);
}
