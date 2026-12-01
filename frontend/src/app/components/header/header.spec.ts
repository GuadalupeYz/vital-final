import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService, API_URL } from '../../services/auth';
import { HeaderComponent } from './header';

const token = (payload: object) => `x.${btoa(JSON.stringify(payload))}.y`;

describe('HeaderComponent session changes', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(HeaderComponent);
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => { http.verify(); localStorage.clear(); });

  it('updates the existing header after async login without manual detection or NG0100', async () => {
    expect(fixture.nativeElement.textContent).toContain('Iniciar sesión');
    auth.login('test@example.test', 'solo-test').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush({
      access_token: token({ rol: 'admin', exp: Date.now() / 1000 + 3600 }),
      usuario: { id: 1, nombre: 'Test', email: 'test@example.test' },
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Cerrar sesión');
    expect(fixture.nativeElement.textContent).not.toContain('Iniciar sesión');
    expect(fixture.nativeElement.textContent).toContain('Resúmenes IA');
    expect(fixture.nativeElement.textContent).not.toContain('Mis planes');
    expect(() => fixture.checkNoChanges()).not.toThrow();
    auth.logout();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Iniciar sesión');
    expect(() => fixture.checkNoChanges()).not.toThrow();
  });

  it('does not mutate storage while rendering an expired session', async () => {
    const expired = token({ rol: 'admin', exp: 1 });
    auth.login('test@example.test', 'solo-test').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush({ access_token: expired, usuario: { id: 1 } });
    await fixture.whenStable();
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('token')).toBe(expired);
    expect(() => fixture.checkNoChanges()).not.toThrow();
  });

  it('muestra solo el menú del rol y colapsa el menú móvil al navegar', async () => {
    auth.login('p@example.test', 'solo-test').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush({
      access_token: token({ rol: 'paciente', exp: Date.now() / 1000 + 3600 }),
      usuario: { id: 2, nombre: 'Paula', email: 'p@example.test' },
    });
    await fixture.whenStable();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Mis planes');
    expect(texto).toContain('Paula');
    expect(texto).not.toContain('Resúmenes IA');
    expect(texto).not.toContain('Mis pacientes');

    const collapse = fixture.nativeElement.querySelector('#vitalNav') as HTMLElement;
    expect(collapse.classList).not.toContain('show');
    (fixture.nativeElement.querySelector('.navbar-toggler') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(collapse.classList).toContain('show');
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    (fixture.nativeElement.querySelector('.nav-link') as HTMLAnchorElement).click();
    await fixture.whenStable();
    expect(collapse.classList).not.toContain('show');
  });

  it('muestra el menú de recepción para el empleado', async () => {
    auth.login('r@example.test', 'solo-test').subscribe();
    http.expectOne(`${API_URL}/auth/login`).flush({
      access_token: token({ rol: 'empleado', exp: Date.now() / 1000 + 3600 }),
      usuario: { id: 5, nombre: 'Rocío', email: 'r@example.test' },
    });
    await fixture.whenStable();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Pacientes');
    expect(texto).toContain('Turnos');
    expect(texto).toContain('Recepción');
    expect(texto).not.toContain('Fichas');
    expect(texto).not.toContain('Resúmenes IA');
    expect(texto).not.toContain('Profesionales');
  });
});
