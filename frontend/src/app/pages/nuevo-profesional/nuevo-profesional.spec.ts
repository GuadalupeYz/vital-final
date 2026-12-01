import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { NuevoProfesional } from './nuevo-profesional';
import { API_URL } from '../../services/auth';

describe('NuevoProfesional', () => {
  async function setup(id: string | null) {
    await TestBed.configureTestingModule({
      imports: [NuevoProfesional],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => id } } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(NuevoProfesional);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/public/staff`).flush([]);
    return { fixture, http, c: fixture.componentInstance };
  }

  it('crea un profesional con POST /profesionales y especialidades múltiples', async () => {
    const { http, c } = await setup(null);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    c.guardar();
    http.expectNone(`${API_URL}/profesionales`);
    c.form.setValue({ nombre: 'Lic. Nueva', email: 'nueva@example.test', telefono: '2615550000', dni: '30111222', contrasena: 'solo-demo', tipo: 'entrenador', descripcion: 'Funcional' });
    c.alternar('Postural');
    c.alternar('Deportología');
    c.guardar();
    const req = http.expectOne(`${API_URL}/profesionales`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({ nombre: 'Lic. Nueva', tipo: 'entrenador', especialidades: ['Postural', 'Deportología'], contrasena: 'solo-demo' });
    req.flush({ id: 20 });
    expect(navigate).toHaveBeenCalled();
  });

  it('en edición carga el profesional y guarda con PUT sin enviar contraseña vacía', async () => {
    const { http, c } = await setup('7');
    http.expectOne(`${API_URL}/profesional/7`).flush({
      id: 7, usuario: { id: 1, nombre: 'Prof Real', email: 'p@e.test', telefono: '2615551111', dni: '30999888' },
      tipo: 'kinesiologo', estado: 'activo', descripcion: 'Desc', especialidades: [{ id: 1, nombre: 'Postural' }],
    });
    expect(c.form.controls.nombre.value).toBe('Prof Real');
    expect(c.seleccionadas()).toEqual(['Postural']);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    c.guardar();
    const put = http.expectOne(`${API_URL}/profesional/7`);
    expect(put.request.method).toBe('PUT');
    expect('contrasena' in put.request.body).toBe(false);
    put.flush({});
  });

  it('informa el conflicto 409 por email o DNI duplicado', async () => {
    const { http, c } = await setup(null);
    c.form.setValue({ nombre: 'Dup', email: 'dup@example.test', telefono: '2615550000', dni: '30111222', contrasena: 'abcd', tipo: 'kinesiologo', descripcion: '' });
    c.guardar();
    http.expectOne(`${API_URL}/profesionales`).flush({ message: 'Ya existe un usuario con ese email' }, { status: 409, statusText: 'Conflict' });
    expect(c.error()).toContain('Ya existe');
  });
});
