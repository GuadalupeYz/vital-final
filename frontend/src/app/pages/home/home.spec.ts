import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { HomeComponent } from './home';
import { API_URL } from '../../services/auth';

describe('HomeComponent', () => {
  let fixture: ComponentFixture<HomeComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(HomeComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  it('muestra el estado de carga y luego el staff agrupado por especialidad', () => {
    expect(fixture.nativeElement.textContent).toContain('Cargando profesionales');
    http.expectOne(`${API_URL}/public/staff`).flush([
      { especialidad: 'Postural', profesionales: [{ id: 1, nombre: 'Lic. Ana', tipo: 'kinesiologo', descripcion: 'Columna' }] },
      { especialidad: 'Deportología', profesionales: [{ id: 2, nombre: 'Prof. Leo', tipo: 'entrenador', descripcion: null }] },
    ]);
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('POSTURAL');
    expect(texto).toContain('Lic. Ana');
    expect(texto).toContain('Entrenador/a');
    expect(fixture.nativeElement.querySelectorAll('article').length).toBe(2);
  });

  it('muestra el estado vacío y el error con reintento', () => {
    http.expectOne(`${API_URL}/public/staff`).flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Pronto vas a poder conocer');
    fixture.componentInstance.cargar();
    http.expectOne(`${API_URL}/public/staff`).flush('x', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No pudimos cargar el equipo');
  });
});
