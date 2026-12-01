import { TestBed } from '@angular/core/testing';
import { ConfirmBanner } from './confirm-banner';

describe('ConfirmBanner', () => {
  it('renders title, message and emits confirmar/cancelar', () => {
    const fixture = TestBed.createComponent(ConfirmBanner);
    const confirmSpy = vi.fn();
    const cancelSpy = vi.fn();
    fixture.componentRef.setInput('titulo', 'Confirmar');
    fixture.componentRef.setInput('tituloId', 'conf-1');
    fixture.componentRef.setInput('mensaje', '¿Seguro?');
    fixture.componentRef.setInput('textoConfirmar', 'Sí, eliminar');
    fixture.componentRef.setInput('textoCancelar', 'No');
    fixture.componentInstance.confirmar.subscribe(confirmSpy);
    fixture.componentInstance.cancelar.subscribe(cancelSpy);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[role="group"]')?.getAttribute('aria-labelledby')).toBe('conf-1');
    expect(el.textContent).toContain('¿Seguro?');
    const [btnConfirm, btnCancel] = Array.from(el.querySelectorAll('button')) as HTMLButtonElement[];
    btnConfirm.click();
    btnCancel.click();
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });
});
