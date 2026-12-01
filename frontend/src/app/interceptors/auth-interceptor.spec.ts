import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from './auth-interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  it('adds the Bearer token when there is a session', () => {
    localStorage.setItem('token', 'abc');
    http.get('/api/pacientes').subscribe();
    expect(ctrl.expectOne('/api/pacientes').request.headers.get('Authorization')).toBe('Bearer abc');
  });

  it('does not add the header without a session', () => {
    http.get('/api/pacientes').subscribe();
    expect(ctrl.expectOne('/api/pacientes').request.headers.has('Authorization')).toBe(false);
  });

  it('ante un 401 limpia la sesión y redirige a /login', () => {
    localStorage.setItem('token', 'abc');
    localStorage.setItem('rol', 'admin');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http.get('/api/pacientes').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/pacientes').flush({ msg: 'Token expirado' }, { status: 401, statusText: 'Unauthorized' });
    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { sesion: 'expirada' } });
  });

  it('un 401 del propio login (credenciales incorrectas) no redirige', () => {
    localStorage.setItem('token', 'abc');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    ctrl.expectOne('/api/auth/login').flush({ message: 'Email o contraseña incorrectos' }, { status: 401, statusText: 'Unauthorized' });
    expect(navigate).not.toHaveBeenCalled();
  });
});
