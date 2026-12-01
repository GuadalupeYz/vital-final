import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { GestionEmpleados } from './gestion-empleados';
import { API_URL } from '../../services/auth';
import { authInterceptor } from '../../interceptors/auth-interceptor';

const emp = (over: object = {}) => ({
  id: 3, nombre: 'Rocío Recepción', email: 'rocio@example.com',
  usuario: { id: 9, nombre: 'Rocío Recepción', email: 'rocio@example.com', telefono: '2615550001', dni: '30111222' },
  create_at: '2026-11-01T10:00:00Z', update_at: '2026-11-01T10:00:00Z', ...over,
});
const respuesta = (items = [emp()]) => ({ empleados: items, page: 1, per_page: 10, total: items.length, pages: items.length ? 1 : 0 });

describe('GestionEmpleados', () => {
  let fixture: ComponentFixture<GestionEmpleados>;
  let component: GestionEmpleados;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('token', 'token-prueba');
    await TestBed.configureTestingModule({
      imports: [GestionEmpleados],
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(GestionEmpleados);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });
  afterEach(() => { http.verify(); localStorage.clear(); });

  const listado = () => http.expectOne(r => r.url === `${API_URL}/empleados` && r.method === 'GET');

  it('lista los empleados con token y sus datos de contacto', () => {
    const req = listado();
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-prueba');
    req.flush(respuesta());
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Rocío Recepción');
    expect(texto).toContain('30111222');
  });

  it('filtra por nombre o email', () => {
    listado().flush(respuesta());
    component.filtros.setValue({ q: ' rocio ' });
    component.filtrar();
    const req = listado();
    expect(req.request.params.get('q')).toBe('rocio');
    req.flush(respuesta([]));
  });

  it('no envía el alta si el formulario es inválido', () => {
    listado().flush(respuesta());
    component.abrirAlta();
    component.form.patchValue({ nombre: 'Ana', email: 'no-es-email', telefono: '12', dni: 'abc', contrasena: '1' });
    component.guardar();
    http.expectNone(`${API_URL}/empleados`);
    expect(component.invalido('email')).toBe(true);
    expect(component.invalido('dni')).toBe(true);
  });

  it('crea un empleado y recarga el listado', () => {
    listado().flush(respuesta([]));
    component.abrirAlta();
    component.form.setValue({ nombre: ' Ana Gómez ', email: 'ana@example.com', telefono: '2615550000', dni: '30111223', contrasena: 'clave' });
    component.guardar();
    const req = http.expectOne(r => r.url === `${API_URL}/empleados` && r.method === 'POST');
    expect(req.request.body).toEqual({ nombre: 'Ana Gómez', email: 'ana@example.com', telefono: '2615550000', dni: '30111223', contrasena: 'clave' });
    req.flush(emp({ nombre: 'Ana Gómez' }));
    expect(component.creando()).toBe(false);
    listado().flush(respuesta([emp({ nombre: 'Ana Gómez' })]));
  });

  it('muestra el error del backend si el email ya existe', () => {
    listado().flush(respuesta([]));
    component.abrirAlta();
    component.form.setValue({ nombre: 'Ana', email: 'ana@example.com', telefono: '2615550000', dni: '30111223', contrasena: 'clave' });
    component.guardar();
    http.expectOne(r => r.method === 'POST').flush({ message: 'Ya existe un usuario con ese email' }, { status: 409, statusText: 'Conflict' });
    expect(component.errorAlta()).toContain('Ya existe un usuario con ese email');
    expect(component.creando()).toBe(true);
  });

  it('elimina tras confirmar', () => {
    listado().flush(respuesta());
    component.eliminando.set(component.empleados()[0]);
    component.confirmarEliminar();
    const req = http.expectOne(`${API_URL}/empleado/3`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ message: 'ok' });
    expect(component.eliminando()).toBeNull();
    listado().flush(respuesta([]));
  });
});
