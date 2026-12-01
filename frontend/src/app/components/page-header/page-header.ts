import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  standalone: true,
  templateUrl: './page-header.html',
})
export class PageHeader {
  titulo = input.required<string>();
  subtitulo = input<string>();
  descripcion = input<string>();
  centrado = input(false);
  tituloClase = input<string>();
  subtituloSecundario = input(false);

  clasesTitulo = computed(() => {
    const base = this.tituloClase() ?? (this.centrado() ? 'vital-title' : 'h4 fw-bold');
    return this.centrado() && !base.includes('text-center') ? `${base} text-center` : base;
  });

  clasesSubtitulo = computed(() => {
    const base = this.subtituloSecundario() ? 'text-secondary' : 'fs-5';
    const extra = this.descripcion() ? ' mb-1' : '';
    return `${base}${extra}${this.centrado() ? ' text-center' : ''}`;
  });
}
