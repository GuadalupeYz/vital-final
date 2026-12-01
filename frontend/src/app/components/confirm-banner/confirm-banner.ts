import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-banner',
  standalone: true,
  template: `
    <div class="alert alert-warning" [class]="clase()" role="group" [attr.aria-labelledby]="tituloId() ?? null">
      @if (titulo()) {
        <h3 [id]="tituloId()" class="h6">{{ titulo() }}</h3>
      }
      @if (mensaje()) {
        <p class="mb-2">{{ mensaje() }}</p>
      } @else {
        <p class="mb-2"><ng-content /></p>
      }
      <div class="acciones">
        <button type="button" class="btn btn-bordo" [class.btn-sm]="pequeno()" [disabled]="deshabilitado()" (click)="confirmar.emit()">
          {{ textoConfirmar() }}
        </button>
        <button type="button" class="btn btn-outline-secondary" [class.btn-sm]="pequeno()" [disabled]="deshabilitado()" (click)="cancelar.emit()">
          {{ textoCancelar() }}
        </button>
      </div>
    </div>
  `,
})
export class ConfirmBanner {
  titulo = input<string>();
  tituloId = input<string>();
  mensaje = input<string>();
  textoConfirmar = input('Confirmar');
  textoCancelar = input('Cancelar');
  deshabilitado = input(false);
  pequeno = input(true);
  clase = input('');

  confirmar = output<void>();
  cancelar = output<void>();
}
