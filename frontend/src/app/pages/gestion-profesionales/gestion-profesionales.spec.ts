import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { GestionProfesionales } from './gestion-profesionales';
import { API_URL } from '../../services/auth';
import { authInterceptor } from '../../interceptors/auth-interceptor';
import { NotificacionService } from '../../services/notificaciones';

const prof = (over: object = {}) => ({
  id: 7, nombre: 'Persona real', email: 'real@example.com', usuario: { id: 23, nombre: 'Persona real', email: 'real@example.com' },
  tipo: 'entrenador', estado: 'activo', descripcion: null, especialidades: [{ id: 1, nombre: 'Postural' }], ...over,
});
const respuesta = (items = [prof()], page = 1, pages = 3) => ({ profesionales: items, page, per_page: 10, total: 21, pages });

describe('GestionProfesionales', () => {
  let fixture: ComponentFixture<GestionProfesionales>;
  let component: GestionProfesionales;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('token', 'token-prueba');
    await TestBed.configureTestingModule({
      imports: [GestionProfesionales],
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(GestionProfesionales);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });
  afterEach(() => { http.verify(); localStorage.clear(); });

  const listado = (page = 1) => http.expectOne(r => r.url === `${API_URL}/profesionales` && r.params.get('page') === String(page));

  it('muestra tipo y especialidades reales', () => {
    const req = listado();
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-prueba');
    req.flush(respuesta());
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Persona real');
    expect(texto).toContain('Entrenador/a');
    expect(texto).toContain('Postural');
    expect(texto).not.toContain('No disponible');
    expect(component.total()).toBe(21);
  });

  it('aplica filtros de tipo, estado, especialidad y búsqueda', () => {
    listado().flush(respuesta());
    component.filtros.setValue({ q: 'ana', tipo: 'kinesiologo', estado: 'suspendido', especialidad: 'Postural' });
    component.filtrar();
    const req = listado();
    expect(req.request.params.get('q')).toBe('ana');
    expect(req.request.params.get('tipo')).toBe('kinesiologo');
    expect(req.request.params.get('estado')).toBe('suspendido');
    expect(req.request.params.get('especialidad')).toBe('Postural');
    req.flush(respuesta([]));
  });

  it('suspende y reactiva con PUT /profesional/:id', () => {
    listado().flush(respuesta());
    component.cambiarEstado(component.profesionales()[0], 'suspendido');
    const put = http.expectOne(`${API_URL}/profesional/7`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ estado: 'suspendido' });
    put.flush(prof({ estado: 'suspendido' }));
    listado().flush(respuesta([prof({ estado: 'suspendido' })]));
    expect(TestBed.inject(NotificacionService).actual()?.texto).toContain('suspendió');
  });

  it('muestra un error cuando falla el listado', () => {
    listado().flush({ message: 'Sin permiso' }, { status: 403, statusText: 'Forbidden' });
    expect(component.error()).toBe('Sin permiso');
  });
});
