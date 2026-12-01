import { HttpErrorResponse } from '@angular/common/http';
import { Bloqueo } from '../models/clinica';

const MOTIVOS: Record<string, string> = {
  sesiones_impagas: 'sesiones impagas',
  alta_pendiente: 'alta médica pendiente',
};

/** Texto legible de un motivo de suspensión (acepta los valores fijos o texto libre). */
export function motivoLabel(motivo: string | null | undefined): string {
  if (!motivo) return '';
  return MOTIVOS[motivo] ?? motivo;
}

/** Mensaje claro para el paciente cuando el backend le bloquea la información clínica. */
export function mensajeBloqueo(motivo: Bloqueo | string | null | undefined, motivoSuspension?: string | null): string {
  if (motivo === 'pendiente_validacion') {
    return 'Tu cuenta está en espera de validación; un empleado la habilitará en tu primera visita.';
  }
  if (motivo === 'suspendido') {
    const m = motivoLabel(motivoSuspension);
    return `Tu acceso está suspendido${m ? ': ' + m : ''}. Comunicate con el centro.`;
  }
  return '';
}

/** Extrae el mensaje del backend ({message}) o devuelve uno por defecto según el estado. */
export function mensajeError(err: unknown, porDefecto: string): string {
  const e = err as HttpErrorResponse | undefined;
  if (e && e.status === 0) return 'No se pudo conectar con el servidor. Revisá tu conexión.';
  const msg = e?.error?.message ?? e?.error?.error;
  if (typeof msg === 'string' && msg) return msg;
  return porDefecto;
}

export function hoyIso(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

/** Suma semanas a una fecha YYYY-MM-DD y devuelve YYYY-MM-DD ('' si la entrada no es válida). */
export function sumarSemanas(iso: string, semanas: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m || !Number.isFinite(semanas)) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + semanas * 7));
  return d.toISOString().slice(0, 10);
}

/** YYYY-MM-DD -> DD-MM-YYYY */
export function aFechaLocal(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : iso;
}

function escapar(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function enLinea(t: string): string {
  return escapar(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>');
}

/** Markdown mínimo y seguro (escapa HTML): títulos, listas, negritas y saltos de línea. */
export function markdownSimple(texto: string): string {
  const out: string[] = [];
  let lista = false;
  for (const linea of (texto ?? '').split(/\r?\n/)) {
    const li = /^\s*(?:[-*•]|\d+\.)\s+(.*)$/.exec(linea);
    if (li) {
      if (!lista) { out.push('<ul>'); lista = true; }
      out.push(`<li>${enLinea(li[1])}</li>`);
      continue;
    }
    if (lista) { out.push('</ul>'); lista = false; }
    const h = /^#{1,6}\s+(.*)$/.exec(linea);
    if (h) out.push(`<p class="fw-bold mb-1">${enLinea(h[1])}</p>`);
    else if (linea.trim()) out.push(`<p class="mb-2">${enLinea(linea)}</p>`);
  }
  if (lista) out.push('</ul>');
  return out.join('');
}
