import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';

import { authGuard, guestGuard } from './auth-guard';

const tokenWith = (payload: object) => `x.${btoa(JSON.stringify(payload))}.y`;

describe('authGuard', () => {
  let router: Router;

  const run = (roles?: string[]) =>
    TestBed.runInInjectionContext(() =>
      authGuard({ data: roles ? { roles } : {} } as unknown as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  const login = (rol: string, exp = Date.now() / 1000 + 3600) => {
    localStorage.setItem('token', tokenWith({ rol, exp }));
    localStorage.setItem('rol', rol);
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    router = TestBed.inject(Router);
  });

  it('redirects to /login without a session', () => {
    expect(router.serializeUrl(run() as UrlTree)).toBe('/login');
  });

  it('redirects to /login and clears the session when the token expired', () => {
    login('admin', Date.now() / 1000 - 10);
    expect(router.serializeUrl(run(['admin']) as UrlTree)).toBe('/login');
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('lets an empleado into the recepción routes', () => {
    login('empleado');
    expect(run(['admin', 'empleado'])).toBe(true);
  });

  it('allows access when the rol is permitted', () => {
    login('paciente');
    expect(run(['paciente'])).toBe(true);
  });

  it.each([
    ['paciente', 'admin', '/home-paciente'],
    ['profesional', 'admin', '/mis-pacientes'],
    ['admin', 'paciente', '/panel-admin'],
    ['empleado', 'profesional', '/gestion-pacientes'],
  ])('redirects a %s to its own start page when the route needs %s', (rol, requerido, inicio) => {
    login(rol);
    expect(router.serializeUrl(run([requerido]) as UrlTree)).toBe(inicio);
  });

  const guest = () => TestBed.runInInjectionContext(() => guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));

  it('guestGuard lets visitors in', () => {
    expect(guest()).toBe(true);
  });

  it('guestGuard redirects logged-in users to their start page', () => {
    login('profesional');
    expect(router.serializeUrl(guest() as UrlTree)).toBe('/mis-pacientes');
  });
});
