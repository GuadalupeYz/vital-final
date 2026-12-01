import { Pipe, PipeTransform } from '@angular/core';

const ESTADOS_FICHA: Record<string, string> = { activa: 'Activa', cerrada: 'Cerrada' };
const TIPOS_PROFESIONAL: Record<string, string> = { kinesiologo: 'Kinesiólogo/a', entrenador: 'Entrenador/a' };

function capitalizar(texto: string): string {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
}

/** Etiqueta visible del estado de una ficha ('activa' -> 'Activa', 'cerrada' -> 'Cerrada'). */
export function etiquetaEstadoFicha(estado: string | null | undefined): string {
  const clave = (estado ?? '').toLowerCase();
  return ESTADOS_FICHA[clave] ?? capitalizar(clave);
}

/** Etiqueta visible del tipo de profesional ('kinesiologo' -> 'Kinesiólogo/a'). */
export function etiquetaTipoProfesional(tipo: string | null | undefined): string {
  const clave = (tipo ?? '').toLowerCase();
  return TIPOS_PROFESIONAL[clave] ?? capitalizar(clave);
}

@Pipe({ name: 'estadoFicha', standalone: true })
export class EstadoFichaPipe implements PipeTransform {
  transform(estado: string | null | undefined): string { return etiquetaEstadoFicha(estado); }
}

@Pipe({ name: 'tipoProfesional', standalone: true })
export class TipoProfesionalPipe implements PipeTransform {
  transform(tipo: string | null | undefined): string { return etiquetaTipoProfesional(tipo); }
}
