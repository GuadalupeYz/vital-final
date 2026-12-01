import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { ListadoTratamientos } from './listado-tratamientos';
import { API_URL } from '../../services/auth';

const token = (rol: string) => `x.${btoa(JSON.stringify({ rol, exp: Date.now() / 1000 + 3600 }))}.y`;

describe('ListadoTratamientos', () => {
  it('lista los planes reales del backend sin datos fijos', async () => {
    localStorage.setItem('token', token('profesional'));
    await TestBed.configureTestingModule({
      imports: [ListadoTratamientos],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(ListadoTratamientos);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === `${API_URL}/planes`).flush({
      planes: [{ id: 3, ficha_id: 8, paciente_id: 1, paciente_nombre: 'Ana Real', profesional_nombre: 'Prof Real', especialidad: 'Postural', nombre: 'Plan lumbar', duracion_semanas: 6, fecha_inicio: '01-11-2026', fecha_fin: '13-12-2026', activo: true, ejercicios: [] }],
      total: 1, page: 1, pages: 1, per_page: 10,
    });
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Plan lumbar');
    expect(texto).toContain('Ana Real');
    expect(texto).not.toContain('Fortalecimiento Lumbar');
    localStorage.clear();
    http.verify();
  });
});
