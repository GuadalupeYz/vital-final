import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { MisPlanes } from './mis-planes';
import { API_URL } from '../../services/auth';

const plan = (id: number, nombre: string) => ({
  id, ficha_id: 1, paciente_id: 1, paciente_nombre: 'Yo', profesional: { id: 1, nombre: 'Prof', tipo: 'kinesiologo' }, profesional_nombre: 'Prof', especialidad: 'Postural',
  nombre, descripcion: 'desc', duracion_semanas: 4, fecha_inicio: '01-11-2026', fecha_fin: '29-11-2026', fecha_inicio_iso: '2026-11-01', fecha_fin_iso: '2026-11-29', activo: true,
  ejercicios: [{ id: 1, ejercicio_id: 2, nombre: 'Puente de glúteos', series: 3, repeticiones: 12, instrucciones: 'Despacio', imagen_url: null }],
});

describe('MisPlanes', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [MisPlanes],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(MisPlanes);
    fixture.detectChanges();
    return { fixture, http: TestBed.inject(HttpTestingController) };
  }

  it('respeta el orden del backend y destaca el primer plan como actual, con ejercicios y notas', async () => {
    const { fixture, http } = await setup();
    http.expectOne(r => r.url === `${API_URL}/planes`).flush({ planes: [plan(9, 'Plan nuevo'), plan(5, 'Plan viejo')], total: 2, page: 1, pages: 1, per_page: 5 });
    fixture.detectChanges();
    http.match(r => r.url === `${API_URL}/notas`).forEach(r => r.flush({ notas: [], total: 0, page: 1, pages: 0, per_page: 50 }));
    fixture.detectChanges();
    const tarjetas = Array.from(fixture.nativeElement.querySelectorAll('app-plan-card')) as HTMLElement[];
    expect(tarjetas.length).toBe(2);
    expect(tarjetas[0].textContent).toContain('Plan nuevo');
    expect(tarjetas[0].textContent).toContain('Plan actual');
    expect(tarjetas[1].textContent).not.toContain('Plan actual');
    expect(tarjetas[0].textContent).toContain('Puente de glúteos');
    expect(tarjetas[0].textContent).toContain('3 series');
  });

  it('muestra el aviso y ningún plan cuando el backend bloquea con 403', async () => {
    const { fixture, http } = await setup();
    http.expectOne(r => r.url === `${API_URL}/planes`).flush(
      { message: 'Acceso suspendido', motivo: 'suspendido', motivo_suspension: 'sesiones_impagas' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Tu acceso está suspendido: sesiones impagas. Comunicate con el centro.');
    expect(fixture.nativeElement.querySelector('app-plan-card')).toBeNull();
  });

  it('indica la cuenta pendiente de validación', async () => {
    const { fixture, http } = await setup();
    http.expectOne(r => r.url === `${API_URL}/planes`).flush({ message: 'x', motivo: 'pendiente_validacion', motivo_suspension: null }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('en espera de validación');
  });
});
