import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField } from './form-field';

@Component({
  standalone: true,
  imports: [FormField],
  template: `
    <app-form-field label="Email" forId="f-email" error="Email inválido." [mostrarError]="mostrar" ayuda="Usá tu correo.">
      <input id="f-email" class="form-control" />
    </app-form-field>
  `,
})
class HostComponent {
  mostrar = true;
}

describe('FormField', () => {
  it('renders label, projected input, error feedback and help text', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('label')?.getAttribute('for')).toBe('f-email');
    expect(el.querySelector('input#f-email')).not.toBeNull();
    expect(el.querySelector('.invalid-feedback.d-block')?.textContent?.trim()).toBe('Email inválido.');
    expect(el.querySelector('.form-text')?.textContent?.trim()).toBe('Usá tu correo.');
  });
});
