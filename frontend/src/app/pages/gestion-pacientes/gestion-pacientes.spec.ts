import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { GestionPacientes } from './gestion-pacientes';
import { API_URL } from '../../services/auth';

describe('GestionPacientes', () => {
  it('renderiza el listado de pacientes del administrador', async () => {
    await TestBed.configureTestingModule({
      imports: [GestionPacientes],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(GestionPacientes);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === `${API_URL}/pacientes`).flush({ pacientes: [], total: 0, page: 1, pages: 0, per_page: 10 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-pacientes-gestion')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No se encontraron pacientes');
    http.verify();
  });
});
