import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-paginador',
  standalone: true,
  template: `
    <nav class="d-flex align-items-center justify-content-between gap-2 mt-3" [attr.aria-label]="etiqueta()">
      <button type="button" class="btn btn-olive btn-sm" [disabled]="deshabilitado() || page() <= 1" (click)="cambiar.emit(page() - 1)">
        <i class="bi bi-chevron-left"></i><span class="d-none d-sm-inline"> Anterior</span>
      </button>
      <span class="text-center small" aria-live="polite">Página {{ pages() ? page() : 0 }} de {{ pages() }} · {{ total() }} {{ unidad() }}</span>
      <button type="button" class="btn btn-olive btn-sm" [disabled]="deshabilitado() || page() >= pages()" (click)="cambiar.emit(page() + 1)">
        <span class="d-none d-sm-inline">Siguiente </span><i class="bi bi-chevron-right"></i>
      </button>
    </nav>
  `,
})
export class Paginador {
  page = input.required<number>();
  pages = input.required<number>();
  total = input(0);
  unidad = input('registros');
  deshabilitado = input(false);
  etiqueta = input('Paginación');
  cambiar = output<number>();
}
