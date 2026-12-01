import { TestBed } from '@angular/core/testing';
import { EjercicioImagen } from './ejercicio-imagen';

describe('EjercicioImagen', () => {
  const crear = (url: string | null) => {
    const fixture = TestBed.createComponent(EjercicioImagen);
    fixture.componentRef.setInput('url', url);
    fixture.componentRef.setInput('alt', 'Sentadilla');
    fixture.detectChanges();
    return fixture;
  };

  it('muestra un ícono cuando no hay imagen', () => {
    const el = crear(null).nativeElement as HTMLElement;
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('i.bi-image')).not.toBeNull();
  });

  it('muestra la imagen y cae al ícono si falla', () => {
    const fixture = crear('https://example.test/a.png');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('img')).not.toBeNull();
    el.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('i.bi-image')).not.toBeNull();
  });
});
