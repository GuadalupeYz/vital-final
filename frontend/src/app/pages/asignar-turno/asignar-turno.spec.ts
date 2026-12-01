import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { AsignarTurno } from './asignar-turno';
import { API_URL } from '../../services/auth';

describe('AsignarTurno', () => {
  it('carga pacientes reales y crea el turno con la fecha en formato DD-MM-YYYY', async () => {
    await TestBed.configureTestingModule({
      imports: [AsignarTurno],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(AsignarTurno);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === `${API_URL}/pacientes`).flush({
      pacientes: [{ id: 4, nombre: 'Ana Real', usuario: { id: 1, nombre: 'Ana Real', email: 'a@e.test', dni: '40111222' }, estado_validacion: 'validado', estado_acceso: 'activo' }],
      total: 1, page: 1, pages: 1, per_page: 20,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ana Real');
    expect(fixture.nativeElement.textContent).not.toContain('Martina');

    const c = fixture.componentInstance;
    c.guardar();
    http.expectNone(`${API_URL}/turnos`);

    c.form.setValue({ paciente_id: '4', fecha: '2026-12-01' });
    c.guardar();
    const req = http.expectOne(`${API_URL}/turnos`);
    expect(req.request.body).toEqual({ paciente_id: 4, fecha: '01-12-2026' });
    req.flush({ id: 1 });
    expect(c.exito()).toContain('Ana Real');
    http.verify();
  });
});
