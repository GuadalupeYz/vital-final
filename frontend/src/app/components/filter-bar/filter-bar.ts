import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-filter-bar',
  standalone: true,
  template: `
    <form (submit)="onSubmit($event)" class="row g-2 align-items-end mb-3">
      <ng-content />
      <div [class]="accionesClase()">
        <button type="submit" class="btn btn-olive flex-fill" [disabled]="deshabilitado()">{{ textoFiltrar() }}</button>
        @if (mostrarLimpiar()) {
          <button type="button" class="btn btn-outline-secondary flex-fill" [disabled]="deshabilitado()" (click)="limpiar.emit()">
            {{ textoLimpiar() }}
          </button>
        }
      </div>
    </form>
  `,
})
export class FilterBar {
  textoFiltrar = input('Filtrar');
  textoLimpiar = input('Limpiar');
  mostrarLimpiar = input(true);
  deshabilitado = input(false);
  accionesClase = input('col-12 col-md-auto d-flex gap-2');

  filtrar = output<void>();
  limpiar = output<void>();

  onSubmit(event: Event): void {
    event.preventDefault();
    this.filtrar.emit();
  }
}
