import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { PlanForm } from './plan-form';
import { API_URL } from '../../services/auth';

describe('PlanForm', () => {
  it('crea un plan con ejercicios del catálogo y pide el envío por email', async () => {
    await TestBed.configureTestingModule({
      imports: [PlanForm],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlanForm);
    fixture.componentRef.setInput('fichaId', 8);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === `${API_URL}/ejercicios`).flush({
      ejercicios: [{ id: 2, nombre: 'Puente', descripcion: '', instrucciones: '', imagen_url: '', create_at: '', update_at: '' }], total: 1, page: 1, pages: 1, per_page: 100,
    });
    fixture.detectChanges();
    const c = fixture.componentInstance;

    c.guardar();
    http.expectNone(`${API_URL}/planes`);

    c.form.patchValue({ nombre: 'Plan lumbar', duracion_semanas: 4, fecha_inicio: '2026-11-22' });
    expect(c.form.controls.fecha_fin.value).toBe('2026-12-20');
    c.agregar('2');
    c.ejercicios.at(0).patchValue({ series: 4, repeticiones: 12 });
    expect(c.disponibles().length).toBe(0);
    c.enviarEmail.set(true);
    let resultado = '';
    c.guardado.subscribe(r => (resultado = r.mensaje));
    c.guardar();
    const req = http.expectOne(`${API_URL}/planes`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({
      ficha_id: 8, nombre: 'Plan lumbar', duracion_semanas: 4, fecha_inicio: '2026-11-22', fecha_fin: '2026-12-20', enviar_email: true,
      ejercicios: [{ ejercicio_id: 2, series: 4, repeticiones: 12 }],
    });
    req.flush({ id: 1, email: { enviado: false, motivo: 'pendiente_validacion' } });
    expect(resultado).toContain('No se envió el email');
  });
});
