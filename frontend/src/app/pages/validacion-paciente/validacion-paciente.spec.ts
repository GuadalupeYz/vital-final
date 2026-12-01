import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { ValidacionPaciente } from './validacion-paciente';
import { API_URL } from '../../services/auth';

const paciente = (over: object = {}) => ({
  id: 12, nombre: 'Paciente Real', usuario: { id: 3, nombre: 'Paciente Real', email: 'real@example.test', telefono: '2615550000', dni: '41222333' },
  estado_validacion: 'espera_validacion', estado_acceso: 'activo', motivo_suspension: null, create_at: '01-11-2026 10:00:00', update_at: '', ...over,
});

describe('ValidacionPaciente', () => {
  it('muestra los datos reales del paciente de la ruta y lo habilita', async () => {
    await TestBed.configureTestingModule({
      imports: [ValidacionPaciente],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '12' } } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ValidacionPaciente);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/paciente/12`).flush(paciente());
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Paciente Real');
    expect(texto).toContain('41222333');
    expect(texto).not.toContain('Martina');

    fixture.componentInstance.habilitar();
    const put = http.expectOne(`${API_URL}/paciente/12/validacion`);
    expect(put.request.method).toBe('PUT');
    put.flush(paciente({ estado_validacion: 'validado' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cuenta habilitada');
    http.verify();
  });
});
