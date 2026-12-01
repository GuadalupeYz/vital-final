import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-error-alert',
  standalone: true,
  template: `
    <div [class]="clases()" role="alert">
      {{ mensaje() }}
      @if (reintentable()) {
        <button type="button" [class]="clasesBoton()" [disabled]="deshabilitado()" (click)="reintentar.emit()">
          {{ textoReintentar() }}
        </button>
      }
    </div>
  `,
})
export class ErrorAlert {
  mensaje = input.required<string>();
  reintentable = input(false);
  textoReintentar = input('Reintentar');
  deshabilitado = input(false);
  centrado = input(false);
  botonClase = input('btn-outline-danger');
  clase = input('');
  reintentar = output<void>();

  clases = computed(() => ['alert alert-danger', this.centrado() ? 'text-center' : '', this.clase()].filter(Boolean).join(' '));
  clasesBoton = computed(() => `btn ${this.botonClase()} btn-sm ms-2`);
}
