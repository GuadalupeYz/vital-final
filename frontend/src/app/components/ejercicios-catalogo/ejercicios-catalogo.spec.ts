import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EjerciciosCatalogo } from './ejercicios-catalogo';
import { API_URL } from '../../services/auth';
import { authInterceptor } from '../../interceptors/auth-interceptor';
import { Ejercicio } from '../../models/ejercicio';

const data = { nombre: 'Ejercicio de prueba', descripcion: 'Movilidad', instrucciones: 'Prueba', imagen_url: 'https://example.test/ejercicio.png' };
const ejercicio: Ejercicio = { ...data, id: 7, create_at: '01-11-2026 00:00:00', update_at: '01-11-2026 00:00:00' };
const respuesta = (items = [ejercicio], page = 1, pages = 2, total = 11) => ({ ejercicios: items, page, pages, total, per_page: 10 });
const token = (rol: string) => `x.${btoa(JSON.stringify({ rol, exp: Date.now()/1000 + 3600 }))}.y`;

describe('EjerciciosCatalogo HTTP integration', () => {
  let fixture: ComponentFixture<EjerciciosCatalogo>;
  let component: EjerciciosCatalogo;
  let http: HttpTestingController;

  async function setup(rol = 'admin') {
    localStorage.setItem('token', token(rol));
    await TestBed.configureTestingModule({
      imports: [EjerciciosCatalogo],
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(EjerciciosCatalogo);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }
  afterEach(() => { http?.verify(); localStorage.clear(); });
  function listado(page = 1, nombre = '', descripcion = '') {
    const req = http.expectOne(r => r.url === `${API_URL}/ejercicios` && r.params.get('page') === String(page));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('per_page')).toBe('10');
    expect(req.request.params.get('nombre')).toBe(nombre || null);
    expect(req.request.params.get('descripcion')).toBe(descripcion || null);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${localStorage.getItem('token')}`);
    return req;
  }
  const button = (text: string): HTMLButtonElement => Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find(b => b.textContent?.trim() === text)!;

  it('loads real JSON fields, paginates with GET and sends both server filters resetting page', async () => {
    await setup();
    expect(fixture.nativeElement.textContent).toContain('Cargando ejercicios');
    listado().flush(respuesta()); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(data.nombre);
    button('Siguiente').click(); listado(2).flush(respuesta([ejercicio], 2));
    component.filtros.setValue({ nombre: 'rodilla', descripcion: 'movilidad' });
    component.filtrar(); listado(1, 'rodilla', 'movilidad').flush(respuesta([],1,0,0));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No se encontraron ejercicios.');
  });

  it('POST creates and reloads after server success; invalid forms do not send requests', async () => {
    await setup(); listado().flush(respuesta());
    component.abrirFormulario(); component.guardar();
    http.expectNone(r => r.method === 'POST');
    component.form.setValue(data); component.guardar(); component.guardar();
    const req = http.expectOne(`${API_URL}/ejercicios`);
    expect(req.request.method).toBe('POST'); expect(req.request.body).toEqual(data);
    expect(req.request.headers.has('Authorization')).toBe(true);
    req.flush(ejercicio, { status:201, statusText:'Created' });
    listado().flush(respuesta());
    expect(component.exito()).toBe('Ejercicio creado.');
    expect(component.mostrarFormulario()).toBe(false);
  });

  it('PUT sends all mandatory fields with the entity id and preserves the form on failure', async () => {
    await setup(); listado().flush(respuesta());
    component.abrirFormulario(ejercicio);
    component.form.controls.nombre.setValue('Editado'); component.guardar();
    const req = http.expectOne(`${API_URL}/ejercicio/7`);
    expect(req.request.method).toBe('PUT'); expect(req.request.body).toEqual({ ...data, nombre:'Editado' });
    req.flush({ message:'Ejercicio asignado' }, { status:409, statusText:'Conflict' });
    expect(component.guardando()).toBe(false);
    expect(component.mostrarFormulario()).toBe(true);
    expect(component.form.controls.nombre.value).toBe('Editado');
    expect(component.ejercicios()[0].nombre).toBe(data.nombre);
    expect(component.errorOperacion()).toBe('Ejercicio asignado');
    component.guardar(); http.expectOne(`${API_URL}/ejercicio/7`).flush({ ...ejercicio, nombre:'Editado' });
    listado().flush(respuesta([{ ...ejercicio, nombre:'Editado' }]));
    expect(component.exito()).toBe('Ejercicio actualizado.');
  });

  it('DELETE requires an explicit confirmation, can be cancelled and only then sends the request', async () => {
    await setup(); listado().flush(respuesta()); fixture.detectChanges();
    button('Eliminar ejercicio').click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Esta acción no se puede deshacer.');
    http.expectNone(r => r.method === 'DELETE');
    button('Cancelar eliminación').click(); http.expectNone(r => r.method === 'DELETE');
    component.solicitarEliminar(ejercicio); fixture.detectChanges();
    button('Confirmar eliminación').click(); component.confirmarEliminar();
    const req = http.expectOne(`${API_URL}/ejercicio/7`);
    expect(req.request.method).toBe('DELETE'); expect(req.request.headers.has('Authorization')).toBe(true);
    req.flush({ message:'Eliminado' }); listado().flush(respuesta([],1,0,0));
    expect(component.exito()).toBe('Ejercicio eliminado.');
  });

  it('shows protected deletion errors without removing displayed data', async () => {
    await setup(); listado().flush(respuesta());
    component.solicitarEliminar(ejercicio); component.confirmarEliminar();
    http.expectOne(`${API_URL}/ejercicio/7`).flush({ message:'Asignado a un plan' }, { status:409,statusText:'Conflict' });
    expect(component.ejercicios()).toEqual([ejercicio]);
    expect(component.errorOperacion()).toBe('Asignado a un plan');
    expect(component.pendienteEliminar()).toBeNull();
  });

  it('handles failed list requests and retries', async () => {
    await setup(); listado().flush({}, {status:500,statusText:'Error'}); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No se pudo cargar');
    expect(fixture.nativeElement.textContent).not.toContain('No se encontraron');
    button('Reintentar catálogo').click(); listado().flush(respuesta());
    expect(component.errorLista()).toBeNull();
  });

  it('keeps professional authoring but hides and guards deletion', async () => {
    await setup('profesional'); listado().flush(respuesta()); fixture.detectChanges();
    expect(button('Editar ejercicio')).toBeTruthy();
    expect(button('Eliminar ejercicio')).toBeUndefined();
    component.solicitarEliminar(ejercicio); component.confirmarEliminar();
    http.expectNone(r => r.method === 'DELETE');
  });

  it('does not expose writes to a patient even if instantiated outside its guarded parent', async () => {
    await setup('paciente'); listado().flush(respuesta()); fixture.detectChanges();
    expect(button('Nuevo ejercicio')).toBeUndefined();
    component.abrirFormulario(ejercicio); component.guardar(); component.solicitarEliminar(ejercicio);
    expect(component.mostrarFormulario()).toBe(false);
    http.expectNone(r => r.method !== 'GET');
  });

  it('recovers the previous page after deleting its last item', async () => {
    await setup(); listado().flush(respuesta());
    component.cambiarPagina(2); listado(2).flush(respuesta([ejercicio],2));
    component.solicitarEliminar(ejercicio); component.confirmarEliminar();
    http.expectOne(`${API_URL}/ejercicio/7`).flush({message:'Eliminado'});
    listado(2).flush(respuesta([],2,1,10));
    listado(1).flush(respuesta([ejercicio],1,1,10));
    expect(component.page()).toBe(1);
  });

  it('cancels obsolete and destroyed GET requests', async () => {
    await setup(); const old = listado();
    component.filtrar(); expect(old.cancelled).toBe(true);
    const current = listado(); fixture.destroy(); expect(current.cancelled).toBe(true);
  });
});
