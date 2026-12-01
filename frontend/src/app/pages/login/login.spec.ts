import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { LoginComponent } from './login';
import { API_URL } from '../../services/auth';

// header.payload.signature with payload {"rol":"admin"}
const ADMIN_TOKEN = `x.${btoa(JSON.stringify({ rol: 'admin' }))}.y`;

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not send the request when the form is invalid', () => {
    component.form.setValue({ email: 'not-an-email', contrasena: '' });
    component.submit();

    http.expectNone(`${API_URL}/auth/login`);
    expect(component.form.controls.email.hasError('email')).toBe(true);
    expect(component.form.controls.contrasena.hasError('required')).toBe(true);
    expect(component.invalid('email')).toBe(true);
  });

  it('stores token and rol and redirects by rol on success', () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    component.form.setValue({ email: 'admin@vital.com', contrasena: '1234' });
    component.submit();

    const req = http.expectOne(`${API_URL}/auth/login`);
    expect(req.request.body).toEqual({ email: 'admin@vital.com', contrasena: '1234' });
    req.flush({ access_token: ADMIN_TOKEN, usuario: { id: 1, email: 'admin@vital.com', nombre: 'Admin' } });

    expect(localStorage.getItem('token')).toBe(ADMIN_TOKEN);
    expect(localStorage.getItem('rol')).toBe('admin');
    expect(navigate).toHaveBeenCalledWith('/panel-admin');
  });

  it('shows the backend message on invalid credentials', () => {
    component.form.setValue({ email: 'a@b.com', contrasena: 'wrong' });
    component.submit();

    http.expectOne(`${API_URL}/auth/login`).flush(
      { message: 'Email o contraseña incorrectos' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(component.error()).toBe('Email o contraseña incorrectos');
    expect(localStorage.getItem('token')).toBeNull();
  });
});
