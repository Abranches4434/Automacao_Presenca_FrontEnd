// Formatadores puros (sem DOM). Datas do backend são "hora de parede" (LocalDate/LocalTime/LocalDateTime),
// por isso são formatadas por texto, sem conversão de fuso.
const pad = x => String(x).padStart(2, '0');
export const fmtDate = iso => { if (!iso) return ''; const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
export const fmtHM = t => (t ? t.slice(0, 5) : '');
// LocalDateTime pode vir sem segundos quando são ":00" (ex.: "2026-11-05T19:03"); sempre exibe HH:MM:SS.
export const fmtTimeFull = iso => {
  if (!iso || iso.length < 16) return '';
  const [h, m, s = '00'] = iso.slice(11).split(':');
  return `${pad(h)}:${pad(m)}:${s.slice(0, 2).padStart(2, '0')}`;
};
export const fmtDateTime = iso => (iso ? `${fmtDate(iso)} ${fmtTimeFull(iso)}` : '');
export const todayBR = () => { const n = new Date(); return `${pad(n.getDate())}/${pad(n.getMonth()+1)}/${n.getFullYear()}`; };
export const fmtPct = v => (v === null || v === undefined ? '—' : `${Math.round(Number(v))}%`);
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
// Presença -> etiqueta (cores do guia: Presente, Falta, Manual). Justificada usa o estilo "Manual" (única cor de aviso do guia).
export const badge = (situacao, origem) => {
  if (situacao === 'PRESENTE') return origem === 'PROFESSOR' ? '<span class="badge b-m">Manual</span>' : '<span class="badge b-p">Presente</span>';
  if (situacao === 'AUSENTE') return '<span class="badge b-f">Falta</span>';
  if (situacao === 'JUSTIFICADA') return '<span class="badge b-m">Justificada</span>';
  return '';
};
export const STATUS_AULA = { AGENDADA:'Agendada', CHAMADA_ABERTA:'Chamada aberta', ENCERRADA:'Encerrada', CANCELADA:'Cancelada' };
