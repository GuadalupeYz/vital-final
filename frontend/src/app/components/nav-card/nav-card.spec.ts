import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { NavCard } from './nav-card';

describe('NavCard', () => {
  let fixture: ComponentFixture<NavCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NavCard],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(NavCard);
    fixture.componentRef.setInput('titulo', 'MIS TURNOS');
    fixture.componentRef.setInput('descripcion', 'Consulta tus próximos turnos.');
    fixture.componentRef.setInput('link', '/mis-turnos');
    fixture.componentRef.setInput('textoBoton', 'VER TURNOS');
  });

  it('renders title, description and a link to the route', async () => {
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('h2')?.textContent).toBe('MIS TURNOS');
    expect(el.textContent).toContain('Consulta tus próximos turnos.');
    const link = el.querySelector('a')!;
    expect(link.textContent).toBe('VER TURNOS');
    expect(link.getAttribute('href')).toBe('/mis-turnos');
  });

  it('renders the icon only when provided', async () => {
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('i')).toBeNull();

    fixture.componentRef.setInput('icono', 'bi-calendar3');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('i').classList).toContain('bi-calendar3');
  });
});
