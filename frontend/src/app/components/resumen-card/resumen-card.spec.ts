import { TestBed } from '@angular/core/testing';
import { ResumenCard } from './resumen-card';

describe('ResumenCard', () => {
  it('renders header, emits generar, and displays AI summary when resultado is set', () => {
    const fixture = TestBed.createComponent(ResumenCard);
    const spy = vi.fn();
    fixture.componentRef.setInput('titulo', 'RESUMEN');
    fixture.componentRef.setInput('tituloId', 'res-1');
    fixture.componentRef.setInput('descripcion', 'Desc');
    fixture.componentInstance.generar.subscribe(spy);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(spy).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('resultado', { fuente: 'llm', resumen: 'Todo bien', datos: {} });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Generado con IA');
    expect(fixture.nativeElement.textContent).toContain('Todo bien');
  });
});
