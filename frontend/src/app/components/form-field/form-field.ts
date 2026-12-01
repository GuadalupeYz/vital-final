import { Component, input } from '@angular/core';

@Component({
  selector: 'app-form-field',
  standalone: true,
  template: `
    <label class="form-label" [class]="labelClase()" [attr.for]="forId()">{{ label() }}</label>
    <ng-content />
    @if (error()) {
      <div class="invalid-feedback" [class.d-block]="mostrarError()">{{ error() }}</div>
    }
    @if (ayuda()) {
      <p class="form-text mb-0">{{ ayuda() }}</p>
    }
  `,
})
export class FormField {
  label = input.required<string>();
  forId = input.required<string>();
  error = input<string | null>(null);
  mostrarError = input(false);
  ayuda = input<string | null>(null);
  labelClase = input('');
}
