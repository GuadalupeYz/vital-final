import { TestBed } from '@angular/core/testing';
import { ErrorAlert } from './error-alert';

describe('ErrorAlert', () => {
  it('renders alert message without retry button by default', () => {
    const fixture = TestBed.createComponent(ErrorAlert);
    fixture.componentRef.setInput('mensaje', 'Ocurrió un error.');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('Ocurrió un error.');
    expect(el.querySelector('button')).toBeNull();
  });

  it('emits reintentar when retry button is clicked', () => {
    const fixture = TestBed.createComponent(ErrorAlert);
    const spy = vi.fn();
    fixture.componentRef.setInput('mensaje', 'Falló.');
    fixture.componentRef.setInput('reintentable', true);
    fixture.componentRef.setInput('textoReintentar', 'Volver a cargar');
    fixture.componentInstance.reintentar.subscribe(spy);
    fixture.detectChanges();
    const btn = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(btn.textContent?.trim()).toBe('Volver a cargar');
    btn.click();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
