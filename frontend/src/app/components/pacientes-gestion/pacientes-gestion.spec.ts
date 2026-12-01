import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PacientesGestion } from './pacientes-gestion';
import { API_URL } from '../../services/auth';
import { authInterceptor } from '../../interceptors/auth-interceptor';

const token = (rol: string) => `x.${btoa(JSON.stringify({ rol, exp: Date.now() / 1000 + 3600 }))}.y`;

const paciente = (over: object = {}) => ({
  id: 5, nombre: 'Paciente Real', usuario: { id: 9, nombre: 'Paciente Real', email: 'real@example.test', telefono: '2615550000', dni: '40111222' },
  estado_validacion: 'espera_validacion', estado_acceso: 'activo', motivo_suspension: null, create_at: '', update_at: '', ...over,
});
const lista = (items = [paciente()], page = 1, pages = 1) => ({ pacientes: items, total: items.length, page, pages, per_page: 10 });

describe('PacientesGestion', () => {
  let fixture: ComponentFixture<PacientesGestion>;
  let component: PacientesGestion;
  let http: HttpTestingController;

  async function setup(modo: 'admin' | 'profesional' = 'admin') {
    localStorage.setItem('token', token(modo));
    await TestBed.configureTestingModule({
      imports: [PacientesGestion],
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(PacientesGestion);
    fixture.componentRef.setInput('modo', modo);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }
  afterEach(() => { http?.verify(); localStorage.clear(); });

  const listado = () => http.expectOne(r => r.url === `${API_URL}/pacientes`);

  it('muestra los pacientes reales del backend con su estado', async () => {
    await setup();
    listado().flush(lista());
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Paciente Real');
    expect(texto).toContain('40111222');
    expect(texto).toContain('En espera');
  });

  it('envía los filtros al backend y vuelve a la primera página', async () => {
    await setup();
    listado().flush(lista());
    component.filtros.patchValue({ q: 'real', estado_validacion: 'validado', estado_acceso: 'suspendido' });
    component.filtrar();
    const req = listado();
    expect(req.request.params.get('q')).toBe('real');
    expect(req.request.params.get('estado_validacion')).toBe('validado');
    expect(req.request.params.get('estado_acceso')).toBe('suspendido');
    expect(req.request.params.get('page')).toBe('1');
    req.flush(lista([]));
  });

  it('valida a un paciente con PUT /paciente/:id/validacion y recarga', async () => {
    await setup();
    listado().flush(lista());
    component.validar(component.pacientes()[0]);
    const put = http.expectOne(`${API_URL}/paciente/5/validacion`);
    expect(put.request.method).toBe('PUT');
    put.flush(paciente({ estado_validacion: 'validado' }));
    listado().flush(lista([paciente({ estado_validacion: 'validado' })]));
    expect(component.exito()).toContain('validado');
  });

  it('suspende con motivo y reactiva sin motivo', async () => {
    await setup();
    listado().flush(lista([paciente({ estado_validacion: 'validado' })]));
    component.abrirSuspension(component.pacientes()[0]);
    component.suspension.setValue({ motivo: 'sesiones_impagas', otro: '' });
    component.confirmarSuspension();
    const put = http.expectOne(`${API_URL}/paciente/5/acceso`);
    expect(put.request.body).toEqual({ estado_acceso: 'suspendido', motivo_suspension: 'sesiones_impagas' });
    put.flush(paciente({ estado_acceso: 'suspendido', motivo_suspension: 'sesiones_impagas' }));
    listado().flush(lista([paciente({ estado_validacion: 'validado', estado_acceso: 'suspendido', motivo_suspension: 'sesiones_impagas' })]));
    component.reactivar(component.pacientes()[0]);
    const reactivar = http.expectOne(`${API_URL}/paciente/5/acceso`);
    expect(reactivar.request.body).toEqual({ estado_acceso: 'activo' });
    reactivar.flush(paciente());
    listado().flush(lista());
  });

  it('en modo profesional ofrece crear ficha solo para pacientes validados', async () => {
    await setup('profesional');
    listado().flush(lista([paciente({ estado_validacion: 'validado' }), paciente({ id: 6, nombre: 'Otro', usuario: { id: 10, nombre: 'Otro', email: 'o@e.test' } })]));
    fixture.detectChanges();
    const botones = (Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]).filter(b => b.textContent?.trim() === 'Crear ficha');
    expect(botones.length).toBe(1);
  });
});
