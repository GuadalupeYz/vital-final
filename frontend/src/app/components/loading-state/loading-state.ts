import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-loading-state',
  standalone: true,
  template: `
    <p role="status" [class]="clases()">
      @if (spinner()) {
        <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
      }{{ mensaje() }}
    </p>
  `,
})
export class LoadingState {
  mensaje = input('Cargando...');
  centrado = input(false);
  spinner = input(true);
  clase = input('');

  clases = computed(() => [this.centrado() ? 'text-center' : '', this.clase()].filter(Boolean).join(' '));
}
