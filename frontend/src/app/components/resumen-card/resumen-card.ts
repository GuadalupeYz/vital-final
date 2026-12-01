import { Component, computed, input, output } from '@angular/core';
import { ResultadoIA } from '../../models/clinica';
import { markdownSimple } from '../../utils/formato';
import { ErrorAlert } from '../error-alert/error-alert';

@Component({
  selector: 'app-resumen-card',
  standalone: true,
  imports: [ErrorAlert],
  template: `
    <section class="card vital-card p-3 p-md-4 mb-4" [attr.aria-labelledby]="tituloId()">
      <div class="row g-2 align-items-end">
        <div class="col-12 col-md">
          <h2 [id]="tituloId()" class="vital-eyebrow h6 mb-1">{{ titulo() }}</h2>
          <p class="text-secondary mb-0">{{ descripcion() }}</p>
        </div>
        <ng-content select="[controles]" />
        <div [class]="botonColClase()">
          <button type="button" class="btn btn-crear w-100" [disabled]="cargando()" (click)="generar.emit()">
            @if (cargando()) {
              <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Generando...
            } @else {
              {{ textoBoton() }}
            }
          </button>
        </div>
      </div>
      @if (error(); as err) {
        <app-error-alert [mensaje]="err" clase="mt-3 mb-0" />
      }
      @if (resultado(); as r) {
        <div class="mt-3">
          <div class="resumen-ia panel-inline mb-3">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <span class="fw-bold"><i class="bi bi-stars me-1"></i>Resumen</span>
              @if (r.fuente === 'llm') {
                <span class="badge rounded-pill text-bg-primary"><i class="bi bi-robot"></i> Generado con IA</span>
              } @else {
                <span class="badge rounded-pill text-bg-secondary"><i class="bi bi-calculator"></i> Cálculo local</span>
              }
            </div>
            <div [innerHTML]="html()"></div>
          </div>
          <ng-content />
        </div>
      }
    </section>
  `,
})
export class ResumenCard {
  titulo = input.required<string>();
  tituloId = input.required<string>();
  descripcion = input.required<string>();
  textoBoton = input('Generar resumen');
  botonColClase = input('col-12 col-md-auto');
  cargando = input(false);
  error = input<string | null>(null);
  resultado = input<ResultadoIA | null>(null);
  generar = output<void>();

  html = computed(() => {
    const r = this.resultado();
    return r ? markdownSimple(r.resumen) : '';
  });
}
