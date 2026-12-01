import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="container py-4">
      <div class="row g-4 align-items-stretch justify-content-center">
        <div class="col-12 col-lg-5">
          <div class="card vital-card p-4 p-md-5 h-100">
            <h1 class="h3 fw-bold">{{ titulo() }}</h1>
            <p class="text-secondary">{{ subtitulo() }}</p>
            <ng-content />
            <hr />
            <p class="mb-2">{{ pieTexto() }}</p>
            <a class="btn btn-turquesa w-100" [routerLink]="pieLink()">{{ pieBoton() }}</a>
          </div>
        </div>
        <div class="col-12 col-lg-5">
          <div class="card vital-card p-4 p-md-5 h-100 text-center d-flex flex-column justify-content-center">
            <span class="vital-logo mx-auto mb-3" style="width:84px;height:84px;font-size:2.5rem"><i class="bi bi-activity"></i></span>
            <p class="vital-brand fs-2">VITAL</p>
            <p class="text-secondary mb-0"><ng-content select="[marca-texto]" /></p>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AuthLayout {
  titulo = input.required<string>();
  subtitulo = input.required<string>();
  pieTexto = input.required<string>();
  pieBoton = input.required<string>();
  pieLink = input.required<string>();
}
