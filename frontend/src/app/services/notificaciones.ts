import { Injectable, signal } from '@angular/core';

export interface Notificacion {
  tipo: 'exito' | 'error';
  texto: string;
}

const DURACION_MS = 6000;

/** Avisos breves (toast) que sobreviven a un cambio de ruta; reemplazan los mensajes por query param. */
@Injectable({ providedIn: 'root' })
export class NotificacionService {
  readonly actual = signal<Notificacion | null>(null);
  private temporizador?: ReturnType<typeof setTimeout>;

  exito(texto: string): void { this.mostrar({ tipo: 'exito', texto }); }
  error(texto: string): void { this.mostrar({ tipo: 'error', texto }); }

  cerrar(): void {
    clearTimeout(this.temporizador);
    this.actual.set(null);
  }

  private mostrar(n: Notificacion): void {
    clearTimeout(this.temporizador);
    this.actual.set(n);
    this.temporizador = setTimeout(() => this.actual.set(null), DURACION_MS);
  }
}
