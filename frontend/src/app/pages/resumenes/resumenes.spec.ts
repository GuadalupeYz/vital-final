import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { Resumenes } from './resumenes';
import { API_URL } from '../../services/auth';

describe('Resumenes', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [Resumenes],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(Resumenes);
    fixture.detectChanges();
    return { fixture, http: TestBed.inject(HttpTestingController) };
  }

  it('genera la especialidad más demandada mostrando spinner, resumen, datos y fuente', async () => {
    const { fixture, http } = await setup();
    fixture.componentInstance.generarEspecialidad();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.spinner-border')).not.toBeNull();
    http.expectOne(`${API_URL}/ia/especialidad-demandada`).flush({
      fuente: 'local', resumen: 'Postural lidera.\n- 3 fichas',
      datos: { mas_demandada: 'Postural', total_fichas: 3, total_planes: 4, especialidades: [{ especialidad: 'Postural', profesionales: 2, fichas: 3, planes: 4 }] },
    });
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Cálculo local');
    expect(texto).toContain('Postural lidera.');
    expect(fixture.nativeElement.querySelector('.resumen-ia li')?.textContent).toContain('3 fichas');
    expect(fixture.nativeElement.querySelectorAll('table tbody tr').length).toBeGreaterThan(0);
  });

  it('envía los días y el mes ingresados y valida los límites', async () => {
    const { fixture, http } = await setup();
    const c = fixture.componentInstance;
    c.dias.set(500);
    c.generarEstancados();
    http.expectNone(r => r.url === `${API_URL}/ia/pacientes-estancados`);
    expect(c.estados().estancados.error).toContain('entre 1 y 365');
    c.dias.set(30);
    c.generarEstancados();
    const r1 = http.expectOne(r => r.url === `${API_URL}/ia/pacientes-estancados`);
    expect(r1.request.params.get('dias')).toBe('30');
    r1.flush({ fuente: 'llm', resumen: 'ok', datos: { dias: 30, cantidad_estancados: 0, total_con_plan_activo: 1, pacientes: [] } });
    c.mes.set('2026-10');
    c.generarInforme();
    const r2 = http.expectOne(r => r.url === `${API_URL}/ia/informe-profesionales`);
    expect(r2.request.params.get('mes')).toBe('2026-10');
    r2.flush({ fuente: 'llm', resumen: 'ok', datos: { mes: '2026-10', profesionales: [], totales: {} } }, );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Generado con IA');
  });

  it('muestra el error cuando el backend falla', async () => {
    const { fixture, http } = await setup();
    fixture.componentInstance.generarEspecialidad();
    http.expectOne(`${API_URL}/ia/especialidad-demandada`).flush({ message: 'Sin permiso' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Sin permiso');
  });
});
