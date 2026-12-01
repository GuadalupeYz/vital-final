import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FormActions } from './form-actions';

describe('FormActions', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormActions],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('emits cancelar and shows loading label when cargando is true', () => {
    const fixture = TestBed.createComponent(FormActions);
    const cancelarSpy = vi.fn();
    fixture.componentRef.setInput('textoEnviar', 'Crear');
    fixture.componentRef.setInput('textoCargando', 'Creando...');
    fixture.componentInstance.cancelar.subscribe(cancelarSpy);
    fixture.detectChanges();

    const [btnCancel, btnSubmit] = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    expect(btnSubmit.textContent?.trim()).toBe('Crear');
    btnCancel.click();
    expect(cancelarSpy).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('cargando', true);
    fixture.detectChanges();
    expect(btnSubmit.textContent?.trim()).toBe('Creando...');
    expect(btnSubmit.disabled).toBe(true);
  });

  it('renders a link when cancelarLink is provided', () => {
    const fixture = TestBed.createComponent(FormActions);
    fixture.componentRef.setInput('cancelarLink', '/panel-admin');
    fixture.componentRef.setInput('textoCancelar', 'Volver');
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.textContent?.trim()).toBe('Volver');
  });
});
