import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { RegistroComponent } from './registro';
import { API_URL } from '../../services/auth';

const PACIENTE_TOKEN = `x.${btoa(JSON.stringify({ rol: 'paciente' }))}.y`;
const VALID = {
  nombre: 'Ana',
  apellido: 'Pérez',
  dni: '40123456',
  telefono: '2615551234',
  email: 'ana@vital.com',
  contrasena: '1234',
  confirmar: '1234',
};

describe('RegistroComponent', () => {
  let component: RegistroComponent;
  let fixture: ComponentFixture<RegistroComponent>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RegistroComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(RegistroComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not send the request when fields are invalid', () => {
    component.form.setValue({ ...VALID, dni: '12.345', email: 'nope' });
    component.submit();

    http.expectNone(`${API_URL}/auth/register`);
    expect(component.form.controls.dni.hasError('pattern')).toBe(true);
    expect(component.form.controls.email.hasError('email')).toBe(true);
  });

  it('flags mismatched passwords', () => {
    component.form.setValue({ ...VALID, confirmar: '9999' });
    component.form.markAllAsTouched();
    component.submit();

    http.expectNone(`${API_URL}/auth/register`);
    expect(component.mismatch()).toBe(true);
  });

  it('registers a paciente, stores the session and redirects', () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    component.form.setValue(VALID);
    component.submit();

    const req = http.expectOne(`${API_URL}/auth/register`);
    expect(req.request.body).toEqual({
      nombre: 'Ana Pérez',
      dni: '40123456',
      telefono: '2615551234',
      email: 'ana@vital.com',
      contrasena: '1234',
      rol: 'paciente',
    });
    req.flush({ access_token: PACIENTE_TOKEN, usuario: { id: 2, email: 'ana@vital.com', nombre: 'Ana Pérez' } });

    expect(localStorage.getItem('token')).toBe(PACIENTE_TOKEN);
    expect(localStorage.getItem('rol')).toBe('paciente');
    expect(navigate).toHaveBeenCalledWith('/home-paciente');
  });
});
