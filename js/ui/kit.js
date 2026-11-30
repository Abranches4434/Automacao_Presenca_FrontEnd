// Componentes reutilizáveis: rótulos de enums, tabela, paginação, modal de formulário, confirmação e aviso.
import { esc, fmtDate, fmtHM, fmtDateTime, fmtPct, STATUS_AULA } from '../format.js';

// ---------- Rótulos (valores dos enums do backend) ----------
export const L = {
  SituacaoAcademica: { ATIVO: 'Ativo', TRANCADO: 'Trancado', FORMADO: 'Formado', JUBILADO: 'Jubilado' },
  Titulacao: { GRADUADO: 'Graduado', ESPECIALISTA: 'Especialista', MESTRE: 'Mestre', DOUTOR: 'Doutor', POS_DOUTOR: 'Pós-doutor' },
  TurmaSituacao: { ABERTA: 'Aberta', EM_ANDAMENTO: 'Em andamento', ENCERRADA: 'Encerrada', CANCELADA: 'Cancelada' },
  PeriodoSituacao: { PLANEJADO: 'Planejado', EM_ANDAMENTO: 'Em andamento', ENCERRADO: 'Encerrado' },
  MatriculaSituacao: { ATIVA: 'Ativa', TRANCADA: 'Trancada', CANCELADA: 'Cancelada', APROVADO: 'Aprovado', REPROVADO_NOTA: 'Reprovado por nota', REPROVADO_FALTA: 'Reprovado por falta' },
  AulaTipo: { REGULAR: 'Regular', REPOSICAO: 'Reposição', EXTRA: 'Extra' },
  AulaStatus: STATUS_AULA,
  TipoAvaliacao: { PROVA: 'Prova', TRABALHO: 'Trabalho', PROJETO: 'Projeto', SEMINARIO: 'Seminário', OUTRO: 'Outro' },
  TipoDiaNaoLetivo: { FERIADO: 'Feriado', RECESSO: 'Recesso', EVENTO: 'Evento' },
  AcaoAuditoria: { CRIACAO: 'Criação', ALTERACAO: 'Alteração', EXCLUSAO: 'Exclusão', ENCERRAMENTO: 'Encerramento', REABERTURA: 'Reabertura', BLOQUEIO: 'Bloqueio' },
  PresencaSituacao: { PRESENTE: 'Presente', AUSENTE: 'Falta', JUSTIFICADA: 'Justificada' },
  PresencaOrigem: { CHECKIN: 'Check-in', PROFESSOR: 'Manual', SISTEMA: 'Sistema', BLE: 'Proximidade' },
  DiaSemana: { MONDAY: 'Segunda', TUESDAY: 'Terça', WEDNESDAY: 'Quarta', THURSDAY: 'Quinta', FRIDAY: 'Sexta', SATURDAY: 'Sábado', SUNDAY: 'Domingo' }
};
export const lbl = (grupo, v) => (v == null ? '' : L[grupo]?.[v] ?? v);
export const opcoesDe = grupo => Object.entries(L[grupo]);

// Etiqueta só com as cores do guia: p = azul (ok), f = vermelho (problema), m = âmbar (aviso/neutro)
export const tag = (texto, tipo = 'm') => `<span class="badge b-${tipo}">${esc(texto)}</span>`;
export const tagAtivo = ativo => tag(ativo ? 'Ativo' : 'Inativo', ativo ? 'p' : 'f');
const TIPO_SIT = {
  ATIVO: 'p', ATIVA: 'p', EM_ANDAMENTO: 'p', APROVADO: 'p', CHAMADA_ABERTA: 'p', ABERTA: 'p',
  CANCELADA: 'f', CANCELADO: 'f', JUBILADO: 'f', REPROVADO_NOTA: 'f', REPROVADO_FALTA: 'f'
};
export const tagSit = (grupo, v) => (v ? tag(lbl(grupo, v), TIPO_SIT[v] || 'm') : '');

// ---------- Formatação ----------
export const num = (v, casas = 2) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
export { fmtDate, fmtHM, fmtDateTime, fmtPct, esc };
export const horario = (h) => `${lbl('DiaSemana', h.diaSemana)} ${fmtHM(h.horaInicio)}–${fmtHM(h.horaFim)}${h.sala ? ' · ' + esc(h.sala) : ''}`;
export const pg = d => d?.page || d || {}; // Page "direto" ou serializado via DTO ({ content, page: {...} })
export const itens = d => (Array.isArray(d) ? d : d?.content || []);

// ---------- Tabela e paginação ----------
export const tabela = (cabecalhos, linhas, vazio = 'Nenhum registro.') =>
  `<div class="card tw"><table class="tbl"><thead><tr>${cabecalhos.map(h => `<th>${h}</th>`).join('')}</tr></thead>
  <tbody>${linhas.join('') || `<tr><td colspan="${cabecalhos.length}" class="muted">${vazio}</td></tr>`}</tbody></table></div>`;

export function paginacao(dados) {
  const p = pg(dados), n = p.number ?? 0, total = p.totalPages ?? 1;
  if (total <= 1) return p.totalElements != null ? `<p class="muted pager">${p.totalElements} registro(s)</p>` : '';
  return `<div class="row pager"><button class="btn sm outline" data-page="${n - 1}" ${n <= 0 ? 'disabled' : ''}>← Anterior</button>
    <span class="muted grow" style="text-align:center">Página ${n + 1} de ${total} · ${p.totalElements} registro(s)</span>
    <button class="btn sm outline" data-page="${n + 1}" ${n + 1 >= total ? 'disabled' : ''}>Próxima →</button></div>`;
}

// Botões de ação: acao('editar', id, 'Editar') -> liga com bind(root, { editar: id => ... })
export const acao = (nome, id, texto, tipo = 'outline') => `<button class="btn sm ${tipo}" data-act="${nome}" data-id="${esc(id)}">${texto}</button>`;
export const acoes = (...btns) => `<div class="acts">${btns.filter(Boolean).join('')}</div>`;
export function bind(root, handlers) {
  root.querySelectorAll('[data-act]').forEach(b => {
    const fn = handlers[b.dataset.act];
    if (fn) b.onclick = ev => { ev.stopPropagation(); fn(b.dataset.id, b); };
  });
}

// ---------- Aviso rápido ----------
export function toast(msg, erro = false) {
  const t = Object.assign(document.createElement('div'), { className: 'toast' + (erro ? ' err-toast' : ''), textContent: msg });
  t.setAttribute('role', 'status');
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}
const msgErro = e => (e?.fields?.length ? e.fields.map(f => f.message).join(' ') : e?.message || String(e));

// Executa uma ação com confirmação opcional e recarrega a tela ao final.
export async function executar(fn, { confirmar, ok, recarregar } = {}) {
  if (confirmar && !confirm(confirmar)) return;
  try { const r = await fn(); if (ok) toast(ok); if (recarregar) await recarregar(r); return r; }
  catch (e) { toast(msgErro(e), true); }
}

// ---------- Modal ----------
function abrirModal(html, largo) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="card modal ${largo ? 'largo' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(bg);
  const fechar = () => { bg.remove(); document.removeEventListener('keydown', esc_); };
  const esc_ = ev => { if (ev.key === 'Escape') fechar(); };
  document.addEventListener('keydown', esc_);
  bg.addEventListener('mousedown', ev => { if (ev.target === bg) fechar(); });
  return { el: bg.firstElementChild, fechar };
}

export function mostrar(titulo, corpo, largo = false) {
  const m = abrirModal(`<div class="row between"><h2 class="title">${esc(titulo)}</h2><button class="x" aria-label="Fechar">×</button></div>
    <div style="margin-top:12px">${corpo}</div>`, largo);
  m.el.querySelector('.x').onclick = m.fechar;
  return m;
}

/*
 * Formulário em modal. Campo: { name, label, type: text|email|password|number|date|time|datetime-local|select|textarea|checkbox,
 *   options: [[valor, rótulo]], value, required, step, min, max, help, vazio: 'texto da opção vazia' }
 * onSubmit(valores) pode lançar ApiError: mensagens de campo (fields) aparecem abaixo de cada campo.
 */
export function formModal({ titulo, campos, botao = 'Salvar', onSubmit, largo = false, antes = '' }) {
  return new Promise(resolve => {
    const m = abrirModal(`<form novalidate><div class="row between"><h2 class="title">${esc(titulo)}</h2><button type="button" class="x" aria-label="Fechar">×</button></div>
      ${antes}<div class="fgrid">${campos.map(campoHtml).join('')}</div>
      <div class="err" data-err-geral role="alert"></div>
      <div class="row" style="margin-top:16px;justify-content:flex-end"><button type="button" class="btn outline" data-cancel>Cancelar</button><button class="btn">${botao}</button></div></form>`, largo);
    const f = m.el.querySelector('form');
    const sair = r => { m.fechar(); resolve(r); };
    m.el.querySelector('.x').onclick = () => sair(null);
    m.el.querySelector('[data-cancel]').onclick = () => sair(null);
    f.querySelector('input,select,textarea')?.focus();
    f.onsubmit = async ev => {
      ev.preventDefault();
      f.querySelectorAll('[data-err-campo]').forEach(e => { e.textContent = ''; });
      const geral = f.querySelector('[data-err-geral]'); geral.textContent = '';
      const valores = {};
      for (const c of campos) {
        if (c.type === 'html') continue;
        const el = f.elements[c.name];
        let v = c.type === 'checkbox' ? el.checked : el.value.trim();
        if (c.type === 'number' && v !== '') v = Number(v);
        if (v === '' && c.type !== 'checkbox') v = null;
        if (c.required && (v === null || v === undefined)) { f.querySelector(`[data-err-campo="${c.name}"]`).textContent = 'Campo obrigatório.'; geral.textContent = 'Verifique os campos.'; return; }
        valores[c.name] = v;
      }
      const btn = f.querySelector('button:not([type])'); btn.disabled = true;
      try { sair((await onSubmit(valores)) ?? true); }
      catch (e) {
        btn.disabled = false;
        let mostrouCampo = false;
        (e.fields || []).forEach(fe => {
          const alvo = f.querySelector(`[data-err-campo="${fe.field}"]`);
          if (alvo) { alvo.textContent = fe.message; mostrouCampo = true; }
        });
        geral.textContent = mostrouCampo ? (e.message || 'Verifique os campos.') : msgErro(e);
      }
    };
  });
}

function campoHtml(c) {
  if (c.type === 'html') return `<div class="full">${c.html}</div>`;
  const id = 'f_' + c.name, v = c.value ?? '';
  const req = c.required ? ' *' : '';
  let input;
  if (c.type === 'select') {
    const vazio = c.vazio !== undefined ? c.vazio : (c.required ? 'Selecione…' : '—');
    input = `<select id="${id}" name="${c.name}">${vazio !== null ? `<option value="">${esc(vazio)}</option>` : ''}
      ${(c.options || []).map(([ov, ol]) => `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select>`;
  } else if (c.type === 'textarea') {
    input = `<textarea id="${id}" name="${c.name}" rows="${c.rows || 3}" ${c.max ? `maxlength="${c.max}"` : ''}>${esc(v)}</textarea>`;
  } else if (c.type === 'checkbox') {
    return `<div class="${c.full ? 'full' : ''}"><label class="chk"><input type="checkbox" name="${c.name}" ${v ? 'checked' : ''}> ${esc(c.label)}</label>
      ${c.help ? `<p class="muted">${esc(c.help)}</p>` : ''}<div class="err" data-err-campo="${c.name}"></div></div>`;
  } else {
    input = `<input id="${id}" name="${c.name}" type="${c.type || 'text'}" value="${esc(v)}" ${c.step ? `step="${c.step}"` : ''} ${c.min != null ? `min="${c.min}"` : ''} ${c.max != null && c.type === 'number' ? `max="${c.max}"` : ''} ${c.max != null && c.type !== 'number' ? `maxlength="${c.max}"` : ''} ${c.autocomplete ? `autocomplete="${c.autocomplete}"` : ''}>`;
  }
  return `<div class="${c.full || c.type === 'textarea' ? 'full' : ''}"><label for="${id}">${esc(c.label)}${req}</label>${input}
    ${c.help ? `<p class="muted" style="margin-top:4px">${esc(c.help)}</p>` : ''}<div class="err" data-err-campo="${c.name}"></div></div>`;
}

// ---------- Barra de filtros (fora de modal) ----------
// filtros: mesmos campos do formModal (sem required). onChange(valores) é chamado ao enviar.
export function filtrosHtml(campos, valores = {}) {
  return `<form class="card filtros" data-filtros>${campos.map(c => campoHtml({ ...c, value: valores[c.name] ?? c.value, required: false })).join('')}
    <div class="acts-f"><button class="btn sm">Filtrar</button><button type="button" class="btn sm outline" data-limpar>Limpar</button></div></form>`;
}
export function ligarFiltros(root, campos, onChange) {
  const f = root.querySelector('[data-filtros]');
  if (!f) return;
  const ler = () => Object.fromEntries(campos.map(c => [c.name, c.type === 'checkbox' ? (f.elements[c.name].checked || '') : f.elements[c.name].value.trim()]));
  f.onsubmit = ev => { ev.preventDefault(); onChange(ler()); };
  f.querySelector('[data-limpar]').onclick = () => onChange({});
}

// ---------- Opções de selects carregadas da API ----------
export async function opcoesApi(fn, rotulo, q = {}) {
  try { return itens(await fn({ size: 100, ...q })).map(x => [x.id, rotulo(x)]); }
  catch { return []; }
}

// ---------- Abas internas (dentro de uma tela) ----------
export const abas = (lista, ativa, base) => `<div class="seg">${lista.map(([k, t]) =>
  `<a href="#${base}/${k}" class="${k === ativa ? 'on' : ''}">${t}</a>`).join('')}</div>`;

// ---------- Grade semanal ----------
const ORDEM_DIAS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
export function gradeHtml(g, { mostrarProfessor = true } = {}) {
  if (!g) return '<div class="card muted">Sem grade.</div>';
  const dias = [...(g.dias || [])].filter(d => d.slots?.length).sort((a, b) => ORDEM_DIAS.indexOf(a.diaSemana) - ORDEM_DIAS.indexOf(b.diaSemana));
  const periodo = g.periodo ? `<p class="muted" style="margin-bottom:10px">Período letivo ${esc(g.periodo.nome)} · ${fmtDate(g.periodo.dataInicio)} a ${fmtDate(g.periodo.dataFim)}</p>` : '';
  if (!dias.length) return periodo + '<div class="card muted">Nenhuma aula na grade deste período.</div>';
  return periodo + `<div class="grid cols">${dias.map(d => `<div class="card"><div class="title">${lbl('DiaSemana', d.diaSemana)}</div>
    ${d.slots.map(s => `<div class="slot"><b>${fmtHM(s.horaInicio)}–${fmtHM(s.horaFim)}</b> ${esc(s.disciplinaNome)}
      <div class="muted">Turma ${esc(s.turmaCodigo)}${s.sala ? ' · ' + esc(s.sala) : ''}${mostrarProfessor && s.professorNome ? ' · ' + esc(s.professorNome) : ''}</div></div>`).join('')}
  </div>`).join('')}</div>`;
}

// ---------- Exportação (PDF/CSV) ----------
export const botoesExportar = (nome) => `<div class="acts"><button class="btn sm outline" data-exp="${nome}" data-fmt="PDF">Exportar PDF</button><button class="btn sm outline" data-exp="${nome}" data-fmt="CSV">Exportar CSV</button></div>`;
export function ligarExportar(root, fns) {
  root.querySelectorAll('[data-exp]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try { await fns[b.dataset.exp](b.dataset.fmt, b.dataset.fmt.toLowerCase()); }
    catch (e) { toast(msgErro(e), true); }
    finally { b.disabled = false; }
  });
}

// Vai para a rota; se já estiver nela, recarrega (mudar o hash já dispara a navegação).
export const irPara = (h, recarregar) => (location.hash.slice(1) === h ? recarregar() : (location.hash = h));

// ---------- Datas ----------
const pad = x => String(x).padStart(2, '0');
export const hojeISO = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };
export const somarDias = (iso, d) => { const [y, m, dd] = iso.split('-').map(Number); const t = new Date(y, m - 1, dd + d); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
// "2026-11-30T10:00" (input datetime-local) -> "2026-11-30T10:00:00" (LocalDateTime ISO do backend)
export const isoDT = v => (v ? (v.length === 16 ? v + ':00' : v) : '');
export { msgErro };
