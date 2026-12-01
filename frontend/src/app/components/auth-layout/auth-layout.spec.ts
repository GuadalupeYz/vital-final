import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthLayout } from './auth-layout';

@Component({
  standalone: true,
  imports: [AuthLayout],
  template: `
    <app-auth-layout titulo="Ingresar" subtitulo="Accedé" pieTexto="¿Sin cuenta?" pieBoton="Crear" pieLink="/registro">
      <p class="contenido">Formulario</p>
      <ng-container marca-texto>Marca VITAL</ng-container>
    </app-auth-layout>
  `,
})
class HostComponent {}

describe('AuthLayout', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders auth card, projected content and brand card', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Ingresar');
    expect(el.querySelector('.contenido')?.textContent).toBe('Formulario');
    expect(el.textContent).toContain('VITAL');
    expect(el.textContent).toContain('Marca VITAL');
  });
});
