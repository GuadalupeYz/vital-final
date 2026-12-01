import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { HomePaciente } from './home-paciente';
import { API_URL } from '../../services/auth';

const token = (rol: string) => `x.${btoa(JSON.stringify({ rol, exp: Date.now() / 1000 + 3600 }))}.y`;

const me = (paciente: object) => ({ usuario: { id: 2, email: 'p@example.test', nombre: 'Paciente real', rol: 'paciente' }, rol: 'paciente', paciente, profesional: null, admin: null });

describe('HomePaciente', () => {
  async function setup() {
    localStorage.clear();
    localStorage.setItem('token', token('paciente'));
    await TestBed.configureTestingModule({
      imports: [HomePaciente],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(HomePaciente);
    fixture.detectChanges();
    return { fixture, http: TestBed.inject(HttpTestingController) };
  }
  afterEach(() => localStorage.clear());

  it('muestra el nombre real y el aviso de cuenta en espera de validación', async () => {
    const { fixture, http } = await setup();
    http.expectOne(`${API_URL}/auth/me`).flush(me({ id: 1, estado_validacion: 'espera_validacion', estado_acceso: 'activo', motivo_suspension: null, bloqueo: 'pendiente_validacion' }));
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Hola Paciente real.');
    expect(texto).toContain('Tu cuenta está en espera de validación; un empleado la habilitará en tu primera visita.');
    http.verify();
  });

  it('muestra el motivo cuando el acceso está suspendido', async () => {
    const { fixture, http } = await setup();
    http.expectOne(`${API_URL}/auth/me`).flush(me({ id: 1, estado_validacion: 'validado', estado_acceso: 'suspendido', motivo_suspension: 'sesiones_impagas', bloqueo: 'suspendido' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Tu acceso está suspendido: sesiones impagas. Comunicate con el centro.');
  });

  it('no muestra aviso cuando el paciente está habilitado', async () => {
    const { fixture, http } = await setup();
    http.expectOne(`${API_URL}/auth/me`).flush(me({ id: 1, estado_validacion: 'validado', estado_acceso: 'activo', motivo_suspension: null, bloqueo: null }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-warning')).toBeNull();
  });
});
