import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PageHeader } from './page-header';

describe('PageHeader', () => {
  let fixture: ComponentFixture<PageHeader>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageHeader],
    }).compileComponents();

    fixture = TestBed.createComponent(PageHeader);
    fixture.componentRef.setInput('titulo', 'MIS TURNOS');
  });

  it('renders a left-aligned title without subtitle by default', async () => {
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('h1')?.textContent).toBe('MIS TURNOS');
    expect(el.querySelector('h1')?.classList).toContain('fw-bold');
    expect(el.querySelector('p')).toBeNull();
  });

  it('renders a centered title and subtitle', async () => {
    fixture.componentRef.setInput('subtitulo', 'Consultá tus turnos.');
    fixture.componentRef.setInput('centrado', true);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('h1')?.classList).toContain('text-center');
    expect(el.querySelector('p')?.textContent).toBe('Consultá tus turnos.');
    expect(el.querySelector('p')?.classList).toContain('text-center');
  });
});
