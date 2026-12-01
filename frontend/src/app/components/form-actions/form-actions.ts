import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-form-actions',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div [class]="clases()">
      @if (cancelarLink(); as link) {
        <a class="btn" [class]="cancelarClase()" [routerLink]="link">{{ textoCancelar() }}</a>
      } @else {
        <button type="button" class="btn" [class]="cancelarClase()" [disabled]="cargando()" (click)="cancelar.emit()">
          {{ textoCancelar() }}
        </button>
      }
      @if (textoEnviar(); as txt) {
        <button
          [type]="tipoEnviar()"
          class="btn"
          [class]="enviarClase()"
          [disabled]="cargando() || deshabilitado()"
          (click)="alEnviar()"
        >
          {{ cargando() ? textoCargando() : txt }}
        </button>
      }
    </div>
  `,
})
export class FormActions {
  textoEnviar = input<string | null>('Guardar');
  textoCargando = input('Guardando...');
  textoCancelar = input('Cancelar');
  cargando = input(false);
  deshabilitado = input(false);
  enviarClase = input('btn-crear');
  cancelarClase = input('btn-outline-secondary');
  cancelarLink = input<string | string[] | null>(null);
  tipoEnviar = input<'submit' | 'button'>('submit');
  alineacion = input<'end' | 'start'>('end');
  clase = input('mt-3');

  cancelar = output<void>();
  confirmar = output<void>();

  clases = computed(() =>
    ['d-flex flex-column flex-sm-row gap-2', this.alineacion() === 'end' ? 'justify-content-end' : '', this.clase()]
      .filter(Boolean)
      .join(' '),
  );

  alEnviar(): void {
    if (this.tipoEnviar() === 'button') this.confirmar.emit();
  }
}
