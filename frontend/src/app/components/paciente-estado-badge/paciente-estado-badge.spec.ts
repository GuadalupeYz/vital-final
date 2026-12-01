import { TestBed } from '@angular/core/testing';
import { PacienteEstadoBadge } from './paciente-estado-badge';

describe('PacienteEstadoBadge', () => {
  it('renders validation badge', () => {
    const fixture = TestBed.createComponent(PacienteEstadoBadge);
    fixture.componentRef.setInput('tipo', 'validacion');
    fixture.componentRef.setInput('estadoValidacion', 'espera_validacion');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('En espera');
  });

  it('renders suspended access badge with reason', () => {
    const fixture = TestBed.createComponent(PacienteEstadoBadge);
    fixture.componentRef.setInput('tipo', 'acceso');
    fixture.componentRef.setInput('estadoAcceso', 'suspendido');
    fixture.componentRef.setInput('motivoSuspension', 'sesiones_impagas');
    fixture.componentRef.setInput('prefijoMotivo', 'Motivo: ');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Suspendido');
    expect(fixture.nativeElement.textContent).toContain('Motivo: sesiones impagas');
  });

  it('renders combined account status', () => {
    const fixture = TestBed.createComponent(PacienteEstadoBadge);
    fixture.componentRef.setInput('tipo', 'cuenta');
    fixture.componentRef.setInput('estadoValidacion', 'validado');
    fixture.componentRef.setInput('estadoAcceso', 'activo');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Validada y activa');
  });
});
