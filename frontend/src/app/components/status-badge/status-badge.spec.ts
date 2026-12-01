import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusBadge } from './status-badge';

describe('StatusBadge', () => {
  let fixture: ComponentFixture<StatusBadge>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusBadge],
    }).compileComponents();

    fixture = TestBed.createComponent(StatusBadge);
  });

  function badge(): HTMLSpanElement {
    return fixture.nativeElement.querySelector('span');
  }

  it('renders the default label and class for the variant', async () => {
    fixture.componentRef.setInput('variante', 'pendiente');
    await fixture.whenStable();

    expect(badge().textContent).toBe('Pendiente');
    expect(badge().classList).toContain('badge-pendiente');
    expect(badge().classList).toContain('rounded-pill');
  });

  it('renders a custom label when texto is provided', async () => {
    fixture.componentRef.setInput('variante', 'habilitado');
    fixture.componentRef.setInput('texto', 'En curso');
    await fixture.whenStable();

    expect(badge().textContent).toBe('En curso');
    expect(badge().classList).toContain('badge-habilitado');
  });
});
